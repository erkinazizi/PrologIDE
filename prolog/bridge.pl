:- encoding(utf8).
/*  Prolog Studio — bridge between the editor and SWI-Prolog.

    Protocol
    --------
    Requests arrive on stdin, one JSON object per line:
        {"id": 7, "cmd": "consult", "file": "/path/to/file.pl"}

    Replies are written to stdout as a line that starts with the
    control character \x01 followed by a JSON object:
        \x01{"id": 7, "ok": true, ...}

    Everything else that appears on stdout is output written by the
    user's own program (write/1, format/2, ...), so the editor can show
    it live in the console. While a query is running, extra lines the
    editor sends to stdin are read by the user's program (read/1 etc.).
*/

:- module(prolog_studio_bridge, []).

:- use_module(library(http/json)).
:- use_module(library(readutil)).
:- use_module(library(lists)).
:- use_module(library(apply)).

:- dynamic
    collecting/0,
    collected/1,
    current_query/2.                   % Engine, VarNames

:- initialization(main, main).

%  ------------------------------------------------------------------
%  Main loop
%  ------------------------------------------------------------------

main :-
    set_prolog_flag(encoding, utf8),
    set_stream(user_input,  encoding(utf8)),
    set_stream(user_output, encoding(utf8)),
    set_stream(user_error,  encoding(utf8)),
    set_stream(user_output, buffer(false)),
    current_prolog_flag(version, V),
    reply(_{event:"ready", version:V}),
    loop.

loop :-
    read_line_to_string(user_input, Line),
    (   Line == end_of_file
    ->  halt(0)
    ;   Line == ""
    ->  loop
    ;   catch(atom_json_dict(Line, Req, [value_string_as(string)]), _, fail)
    ->  dispatch(Req),
        loop
    ;   loop                           % stray input line, ignore
    ).

dispatch(Req) :-
    Id = Req.get(id, 0),
    atom_string(Cmd, Req.get(cmd, "")),
    (   catch(handle(Cmd, Req, Reply0), E, error_reply(E, Reply0))
    ->  true
    ;   Reply0 = _{ok:false, error:"internal failure"}
    ),
    put_dict(id, Reply0, Id, Reply),
    reply(Reply).

error_reply(E, _{ok:false, error:Msg}) :-
    message_string(E, Msg).

reply(Dict) :-
    flush_output(user_output),
    with_output_to(string(S),
                   json_write_dict(current_output, Dict, [width(0)])),
    format(user_output, "~c~s~n", [1, S]),
    flush_output(user_output).

%  ------------------------------------------------------------------
%  Commands
%  ------------------------------------------------------------------

handle(ping, _, _{ok:true}).

%  consult(File): (re)load a file and report errors / warnings.
handle(consult, Req, _{ok:Ok, messages:Msgs}) :-
    stop_query,
    atom_string(File, Req.file),
    file_directory_name(File, Dir),
    catch(working_directory(_, Dir), _, true),
    collect_messages(
        catch(load_files(user:File, [if(true)]), E, (print_message(error, E))),
        Msgs),
    (   memberchk(M, Msgs), M.kind == "error" -> Ok = false ; Ok = true ).

%  query(Text): start a new query, return the first answer.
handle(query, Req, Reply) :-
    stop_query,
    Text = Req.text,
    strip_dot(Text, Clean),
    (   catch(term_string(Goal, Clean,
                          [ variable_names(VarNames), module(user) ]),
              E, true)
    ->  true
    ;   E = error(syntax_error(empty_query), _)
    ),
    (   nonvar(E)
    ->  message_string(E, Msg),
        Reply = _{ok:false, status:"error", error:Msg}
    ;   engine_create(VarNames-Det,
                      call_cleanup(user:Goal, Det = true),
                      Engine),
        assertz(current_query(Engine, VarNames)),
        next_answer(Reply)
    ).

%  next: ask for the next answer of the running query ( ; ).
handle(next, _, Reply) :-
    (   current_query(_, _)
    ->  next_answer(Reply)
    ;   Reply = _{ok:false, status:"none", error:"No query is running"}
    ).

%  stop: abandon the running query ( . ).
handle(stop, _, _{ok:true}) :-
    stop_query.

%  check(Text): fast syntax check of an unsaved buffer.
handle(check, Req, _{ok:true, diagnostics:Diags, definitions:Defs}) :-
    setup_call_cleanup(
        open_string(Req.text, S),
        read_all_terms(S, Diags, Defs0),
        close(S)),
    findall(d(N,A,L),
            ( member(d(N,A,L), Defs0),
              \+ ( member(d(N,A,L2), Defs0), L2 < L ) ),
            Defs1a),
    sort(Defs1a, Defs1),
    maplist(def_dict, Defs1, Defs).

%  builtins: names of all built-in predicates (for completion).
handle(builtins, _, _{ok:true, predicates:Preds}) :-
    findall(N/A,
            ( predicate_property(system:H, defined),
              \+ predicate_property(system:H, imported_from(_)),
              functor(H, N, A),
              sub_atom(N, 0, 1, _, C1),
              char_type(C1, lower)
            ),
            L0),
    findall(N/A,
            ( member(Lib, [lists, apply, aggregate, between, pairs,
                           strings, dicts, yall, solution_sequences]),
              catch(use_module(library(Lib)), _, fail),
              module_property(Lib, exports(Ex)),
              member(N/A, Ex)
            ),
            L1),
    append(L0, L1, L2),
    sort(L2, L),
    findall(_{name:N, arity:A}, member(N/A, L), Preds).

%  doc(Name, Arity): one-line summary from the SWI-Prolog manual, when
%  the manual is installed.
handle(doc, Req, _{ok:true, summary:S}) :-
    atom_string(N, Req.name),
    A = Req.arity,
    (   catch(( use_module(library(pldoc/man_index)),
                man_index:man_object_property(N/A, summary(S0))
              ), _, fail)
    ->  S = S0
    ;   S = ""
    ).

%  ------------------------------------------------------------------
%  Query engine
%  ------------------------------------------------------------------

next_answer(Reply) :-
    current_query(Engine, _),
    flush_output(user_output),
    catch(( engine_next(Engine, Answer) -> R = true(Answer) ; R = false ),
          Error, R = error(Error)),
    flush_output(user_output),
    answer_reply(R, Reply).

answer_reply(true(VarNames-Det), _{ok:true, status:"true", bindings:Bs,
                                   more:More}) :-
    bindings(VarNames, Bs),
    (   Det == true -> More = false, stop_query ; More = true ).
answer_reply(false, _{ok:true, status:"false"}) :-
    stop_query.
answer_reply(error(E), _{ok:true, status:"error", error:Msg}) :-
    stop_query,
    message_string(E, Msg).

stop_query :-
    forall(retract(current_query(E, _)),
           catch(engine_destroy(E), _, true)).

bindings(VarNames, Bs) :-
    exclude(hidden_binding, VarNames, Visible),
    findall(_{name:Name, value:Value},
            ( member(N=V, Visible),
              atom_string(N, Name),
              format(string(Value), "~W",
                     [V, [ quoted(true), portray(true),
                           max_depth(100), variable_names(VarNames),
                           spacing(next_argument) ]])
            ),
            Bs).

hidden_binding(Name=_) :-
    sub_atom(Name, 0, _, _, '_').
hidden_binding(_=V) :-                 % still unbound
    var(V).

strip_dot(Text, Clean) :-
    split_string(Text, "", " \t\r\n", [T0]),
    (   sub_string(T0, B, 1, 0, "."),
        B > 0,
        sub_string(T0, _, 1, 1, Prev),
        \+ memberchk(Prev, [".", "'", "\""])
    ->  sub_string(T0, 0, B, _, Clean)
    ;   Clean = T0
    ).

%  ------------------------------------------------------------------
%  Message collection during consult
%  ------------------------------------------------------------------

collect_messages(Goal, Msgs) :-
    retractall(collected(_)),
    setup_call_cleanup(
        assertz(collecting),
        ignore(Goal),
        retractall(collecting)),
    findall(M, retract(collected(M)), Msgs).

:- multifile user:message_hook/3.

user:message_hook(Term, Kind, Lines) :-
    collecting,
    memberchk(Kind, [error, warning]),
    message_location(Term, File, Line, Col),
    lines_string(Lines, Text),
    atom_string(Kind, KindS),
    (   var(File) -> FileS = "" ; atom_string(File, FileS) ),
    assertz(collected(_{kind:KindS, file:FileS, line:Line,
                        column:Col, message:Text})).

message_location(error(syntax_error(_), file(F, L, LP, _)), F, L, C) :- !,
    C is LP + 1.
message_location(error(_, file(F, L, LP, _)), F, L, C) :- !,
    C is LP + 1.
message_location(_, F, L, 0) :-
    source_location(F, L), !.
message_location(Term, F, L, 0) :-
    sub_term(file(F, L, _, _), Term), atom(F), integer(L), !.
message_location(_, _, 0, 0).

lines_string(Lines, S) :-
    with_output_to(string(S0),
                   print_message_lines(current_output, '', Lines)),
    split_string(S0, "", " \t\r\n", [S]).

message_string(E, S) :-
    (   catch(message_to_codes(E, Codes), _, fail)
    ->  string_codes(S0, Codes),
        split_string(S0, "", " \t\r\n", [S])
    ;   format(string(S), "~q", [E])
    ).

message_to_codes(E, Codes) :-
    '$messages':translate_message(E, Lines, []),
    with_output_to(codes(Codes),
                   print_message_lines(current_output, '', Lines)).

%  ------------------------------------------------------------------
%  Syntax check of an in-memory buffer
%  ------------------------------------------------------------------

read_all_terms(S, Diags, Defs) :-
    catch(read_term(S, T,
                    [ singletons(Singles),
                      term_position(Pos),
                      module(user),
                      syntax_errors(error)
                    ]),
          E, true),
    (   nonvar(E)
    ->  syntax_diag(E, D),
        Diags = [D|Ds],
        (   at_end_of_stream(S) -> Ds = [], Defs = []
        ;   read_all_terms(S, Ds, Defs)
        )
    ;   T == end_of_file
    ->  Diags = [], Defs = []
    ;   stream_position_data(line_count, Pos, Line),
        singleton_diags(Singles, Line, Diags, Ds),
        term_defs(T, Line, Defs, DefsT),
        read_all_terms(S, Ds, DefsT)
    ).

syntax_diag(error(syntax_error(What), stream(_, L, LP, _)),
            _{kind:"error", line:L, column:C, message:Msg}) :- !,
    C is LP + 1,
    syntax_message(What, Msg).
syntax_diag(E, _{kind:"error", line:1, column:1, message:Msg}) :-
    message_string(E, Msg).

syntax_message(What, Msg) :-
    (   catch('$messages':translate_message(
                  error(syntax_error(What), _), Lines, []), _, fail),
        lines_string(Lines, Msg0),
        Msg0 \== ""
    ->  split_string(Msg0, "\n", "", [Msg|_])
    ;   format(string(Msg), "Syntax error: ~w", [What])
    ).

singleton_diags([], _, Ds, Ds).
singleton_diags([Name=_|T], Line, Ds0, Ds) :-
    (   sub_atom(Name, 0, _, _, '_')
    ->  Ds0 = Ds1
    ;   format(string(Msg),
               "Singleton variable: ~w (used only once — rename to _~w if intended)",
               [Name, Name]),
        atom_string(Name, NameS),
        Ds0 = [_{kind:"warning", line:Line, column:0, variable:NameS,
                 message:Msg}|Ds1]
    ),
    singleton_diags(T, Line, Ds1, Ds).

term_defs((:- _), _, D, D) :- !.
term_defs((?- _), _, D, D) :- !.
term_defs((H --> _), L, [d(N, A2, L)|D], D) :- !,
    head_pi(H, N, A), A2 is A + 2.
term_defs((H :- _), L, [d(N, A, L)|D], D) :- !,
    head_pi(H, N, A).
term_defs(H, L, [d(N, A, L)|D], D) :-
    head_pi(H, N, A), !.
term_defs(_, _, D, D).

head_pi(_:H, N, A) :- !, head_pi(H, N, A).
head_pi(H, N, A) :-
    callable(H),
    functor(H, N, A).

def_dict(d(N, A, L), _{name:NS, arity:A, line:L}) :-
    atom_string(N, NS).
