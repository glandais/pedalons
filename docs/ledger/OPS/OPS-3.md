---
id: OPS-3
title: "Le relais de contact en production : regarder un message reçu"
status: done
group: "Recette du backend en conditions réelles"
done: 2026-12-08
e2e: web:green
---

## Livré

`OPS-3` **Le relais de contact d'une annonce : messages reçus et relus** (2026-12-08) —
`ad-contact.{fr,en}` ont été envoyés depuis **staging** vers une boîte Gmail du propriétaire, entre
comptes de démonstration, dans la même séance et avec le même relais Scaleway TEM que `OPS-4`. Dans les
deux messages, l'en-tête `Reply-To` porte l'adresse de la personne qui écrit et le corps, HTML comme
texte, ne l'imprime jamais ; l'expéditeur reste celui de la plateforme. SPF, DKIM et DMARC passent.
Les accents et les sauts de ligne du message sont conservés, et le HTML saisi dedans ressort échappé.
Le HTML a été lu à la source, pas regardé dans un client de messagerie.
