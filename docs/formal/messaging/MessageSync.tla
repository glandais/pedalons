------------------------------ MODULE MessageSync ------------------------------
(***************************************************************************)
(* Une conversation : MessageService.send, edit, changesSince et page, et   *)
(* les deux compteurs de ConversationRepository (docs/LEDGER_*.md MSG-1).   *)
(*                                                                         *)
(* Chaque transaction prend ses numéros, puis valide plus tard ; un lecteur *)
(* lit la tête et les lignes en deux instructions (READ COMMITTED : chacune *)
(* voit ce qui est validé à cet instant), puis avance son curseur.          *)
(*                                                                         *)
(* LOCK = TRUE       numéros pris sous le verrou de la conversation, tenu   *)
(*                   jusqu'à la validation (le code)                        *)
(* LOCK = FALSE      numéros d'une séquence, ou d'un TSID : hors transaction*)
(* HEADFIRST = TRUE  la tête est lue avant les lignes (le code)             *)
(* HEADFIRST = FALSE les lignes d'abord                                     *)
(***************************************************************************)
EXTENDS Integers, FiniteSets

CONSTANTS NSend,      \* envois ; le dernier renvoie le premier message (même clientId)
          NEdit,      \* corrections ou suppressions du premier message
          LIMIT,      \* au-delà de ce nombre de changements : reset
          PAGE,       \* taille de la dernière page
          LOCK, HEADFIRST

Sends == 1..NSend
Edits == (NSend + 1)..(NSend + NEdit)
Txns  == Sends \cup Edits
Client(t) == IF t = NSend THEN 1 ELSE t
None == [seq |-> 0, rev |-> 0]

VARIABLES db,         \* envoi -> [seq, rev] validés
          last,       \* compteurs validés de la conversation
          drawn,      \* compteurs hors transaction (LOCK = FALSE)
          holder,     \* qui tient le verrou, 0 pour personne
          pc, num,    \* par transaction : étape, numéros pris
          rpc, rhead, rrows, rreset,   \* une lecture en cours
          cursor, held, low            \* ce que garde le client

vars == <<db, last, drawn, holder, pc, num, rpc, rhead, rrows, rreset, cursor, held, low>>

Rows == {m \in Sends : db[m] # None}
Max(S) == IF S = {} THEN 0 ELSE CHOOSE x \in S : \A y \in S : y <= x
Min(S) == CHOOSE x \in S : \A y \in S : x <= y

Init ==
  /\ db = [m \in Sends |-> None] /\ last = None /\ drawn = None /\ holder = 0
  /\ pc = [t \in Txns |-> "idle"] /\ num = [t \in Txns |-> None]
  /\ rpc = "idle" /\ rhead = 0 /\ rrows = {} /\ rreset = FALSE
  /\ cursor = 0 /\ held = [m \in Sends |-> 0] /\ low = 1

(* ------------------------------ écrivains ------------------------------ *)
reader == <<rpc, rhead, rrows, rreset, cursor, held, low>>

Sent(t) == \E m \in Rows : Client(m) = Client(t)
\* Le message corrigé : celui du premier clientId, quel que soit l'envoi qui l'a créé.
Target == {m \in Rows : Client(m) = 1}

Lock(t) ==
  /\ pc[t] = "idle" /\ (LOCK => holder = 0)
  /\ holder' = IF LOCK THEN t ELSE holder
  /\ pc' = [pc EXCEPT ![t] = "locked"]
  /\ UNCHANGED <<db, last, drawn, num, reader>>

End(t) == /\ pc' = [pc EXCEPT ![t] = "done"]
          /\ holder' = IF holder = t THEN 0 ELSE holder

\* Déjà envoyé (ou rien à corriger) : rend l'existant, n'écrit rien.
Nothing(t) ==
  /\ pc[t] = "locked" /\ (IF t \in Sends THEN Sent(t) ELSE Target = {})
  /\ End(t) /\ UNCHANGED <<db, last, drawn, num, reader>>

Number(t) ==
  /\ pc[t] = "locked" /\ (IF t \in Sends THEN ~Sent(t) ELSE Target # {})
  /\ LET from == IF LOCK THEN last ELSE drawn
         n == [seq |-> from.seq + (IF t \in Sends THEN 1 ELSE 0), rev |-> from.rev + 1]
     IN /\ num' = [num EXCEPT ![t] = n]
        /\ drawn' = IF LOCK THEN drawn ELSE n
  /\ pc' = [pc EXCEPT ![t] = "numbered"]
  /\ UNCHANGED <<db, last, holder, reader>>

Commit(t) ==
  /\ pc[t] = "numbered"
  /\ (t \in Sends => ~Sent(t))    \* uk_messages_client
  /\ db' = IF t \in Sends
           THEN [db EXCEPT ![t] = num[t]]
           ELSE [m \in Sends |-> IF m \in Target THEN [db[m] EXCEPT !.rev = num[t].rev] ELSE db[m]]
  /\ last' = [seq |-> Max({last.seq, num[t].seq}), rev |-> Max({last.rev, num[t].rev})]
  /\ End(t) /\ UNCHANGED <<drawn, num, reader>>

\* Panne ou contrainte violée : la transaction n'a rien fait. Les numéros d'une séquence restent pris.
Abort(t) ==
  /\ pc[t] \in {"locked", "numbered"}
  /\ End(t) /\ UNCHANGED <<db, last, drawn, num, reader>>

(* ------------------------------- lecteur ------------------------------- *)
writers == <<db, last, drawn, holder, pc, num>>
keep == <<cursor, held, low>>

ReadHead ==
  /\ rpc = (IF HEADFIRST THEN "idle" ELSE "rows")
  /\ rhead' = last.rev
  /\ rpc' = IF HEADFIRST THEN "head" ELSE "apply"
  /\ UNCHANGED <<rrows, rreset, keep, writers>>

ReadRows ==
  /\ rpc = (IF HEADFIRST THEN "head" ELSE "idle")
  /\ LET changed == {m \in Rows : db[m].rev > cursor}
         recent  == {m \in Rows : Cardinality({n \in Rows : db[n].seq > db[m].seq}) < PAGE}
         reset   == Cardinality(changed) > LIMIT
     IN /\ rreset' = reset
        /\ rrows' = {[m |-> m, seq |-> db[m].seq, rev |-> db[m].rev]
                       : m \in (IF reset THEN recent ELSE changed)}
  /\ rpc' = IF HEADFIRST THEN "apply" ELSE "rows"
  /\ UNCHANGED <<rhead, keep, writers>>

Apply ==
  /\ rpc = "apply"
  /\ held' = [m \in Sends |->
                IF \E r \in rrows : r.m = m THEN (CHOOSE r \in rrows : r.m = m).rev
                ELSE IF rreset THEN 0 ELSE held[m]]
  /\ low' = IF rreset THEN Min({r.seq : r \in rrows}) ELSE low
  /\ cursor' = rhead
  /\ rpc' = "idle" /\ rrows' = {} /\ rhead' = 0 /\ rreset' = FALSE
  /\ UNCHANGED writers

Next == \/ \E t \in Txns : Lock(t) \/ Nothing(t) \/ Number(t) \/ Commit(t) \/ Abort(t)
        \/ ReadHead \/ ReadRows \/ Apply

Spec == Init /\ [][Next]_vars

(* ------------------------------ propriétés ----------------------------- *)
\* Un client n'est jamais au-delà d'un changement qu'il n'a pas : il ne le redemanderait plus.
\* (Avant sa page la plus ancienne, il ne prétend rien tenir.)
NothingMissed ==
  \A m \in Rows : (db[m].rev <= cursor /\ db[m].seq >= low) => held[m] >= db[m].rev

\* Le même clientId ne donne qu'un message.
OneMessagePerClientId ==
  \A a, b \in Rows : Client(a) = Client(b) => a = b

\* Des numéros sans trou : « non lus = last_seq - last_read_seq » est exact.
NoGap == {db[m].seq : m \in Rows} = 1..last.seq
=============================================================================
