% Family tree — a first Prolog program.
% Press ⌘R to load it, then try these queries in the console:
%   ?- parent(ali, X).
%   ?- grandparent(ali, Who).
%   ?- ancestor(A, mina).
%   ?- siblings(reza, S).

parent(ali, reza).
parent(ali, sara).
parent(maryam, reza).
parent(maryam, sara).
parent(reza, mina).
parent(reza, omid).
parent(sara, leila).

male(ali).
male(reza).
male(omid).
female(maryam).
female(sara).
female(mina).
female(leila).

father(F, C) :- parent(F, C), male(F).
mother(M, C) :- parent(M, C), female(M).

grandparent(G, C) :-
    parent(G, P),
    parent(P, C).

siblings(A, B) :-
    parent(P, A),
    parent(P, B),
    A \== B.

ancestor(A, D) :- parent(A, D).
ancestor(A, D) :-
    parent(A, X),
    ancestor(X, D).

% Lists and recursion
my_length([], 0).
my_length([_|T], N) :-
    my_length(T, N0),
    N is N0 + 1.

children_count(P, N) :-
    findall(C, parent(P, C), Cs),
    length(Cs, N).

hello :-
    write('Enter your name (end with a full stop): '),
    read(Name),
    format("Hello, ~w!~n", [Name]).
