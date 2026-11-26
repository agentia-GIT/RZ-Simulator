# Journal des modifications

La version (`NetworkSimulator.version` dans `js/Globals.js` et `package.json`) est incrémentée à chaque
modification ; le bouton **À propos → Vérifier les mises à jour** la compare à la dernière *release* du dépôt
https://github.com/agentia-GIT/RZ-Simulator.

## 2.6.0
- **Notation CIDR** étendue aux cartes **LAN du routeur** et à toutes les cartes **LAN du firewall** (masque rempli automatiquement ; la carte WAN du routeur reste sans CIDR).
- **Firewall à 6 interfaces LAN** (WAN + LAN 1 à LAN 6). Les anciennes sauvegardes à 4 cartes se rechargent telles quelles.
- **Case « Activer cette carte »** sur chaque carte LAN du firewall et sur le LAN du routeur : décochée, les champs sont grisés, l'adresse (et le serveur DHCP du firewall) est effacée et la carte **n'apparaît plus sur le graphique** ; seules les adresses LAN activées sont affichées. Une carte activée exige une adresse.

## 2.5.0
- **Notation CIDR** dans le champ « Adresse IP » des objets (hors cartes WAN, routeurs et firewall) : saisir `192.168.1.10/24` remplit automatiquement le masque (255.255.255.0) et affiche la classe et le préfixe ; l'adresse et le masque sont enregistrés séparément. Préfixe de 0 à 32 ; notation invalide refusée ; les règles IP restent appliquées. La saisie classique est inchangée.

## 2.4.1
- **Firewall** : les cartes LAN 1 à 3 n'ont plus de préréglage d'adresse IP (vides à la création) ; plage DHCP par défaut (.100–.200) appliquée si on active le serveur DHCP sans renseigner la plage.

## 2.4.0
- **Nouvel objet Firewall** (menu « Ajouter », icône pare-feu) : 4 cartes réseau indépendantes — **WAN**, **LAN 1**, **LAN 2**, **LAN 3**. Pas de gestion de règles ; le ping sert de confirmation (vers les 3 cartes LAN ou vers Internet), avec pastilles verte/rouge.
- **Carte WAN** : liable uniquement à la zone Internet (refus explicite sinon, et la zone Internet n'accepte que la carte WAN du firewall ou un routeur). Adressage automatique « DHCP » simulé : IP publique fictive, masque et passerelle attribués à la connexion, retirés à la déconnexion ; fenêtre en lecture seule.
- **Cartes LAN** : chaque carte a son propre adressage (préréglé 192.168.1/2/3.1) et un **serveur DHCP en option** (plage par défaut .100–.200, DNS 1/2) ; les clients reçoivent une passerelle = IP de la carte d'arrivée.
- **Réseaux distincts imposés** : deux cartes ne peuvent pas être dans le même réseau (chevauchement refusé avec message explicite).
- Le firewall route entre ses cartes et fait du NAT LAN → WAN. Sauvegarde/chargement complets.
- 2.3.1 : titres de fenêtre « Modifier les infos IP - WAN/LAN » sur les routeurs. Délai APIPA du client DHCP porté à 10 s.

## 2.3.0
- **Règles d'adressage IP** (fenêtre « Modifier les infos IP ») : classes A–E affichées sous l'adresse (avec privée/publique) et masque de la classe proposé ; refus de localhost 127.x.x.x, des classes D/E (multidiffusion/réservée), de 0.x.x.x, d'un masque non contigu, de l'adresse réseau et de l'adresse de diffusion du sous-réseau ; APIPA 169.254.x.y exigeant le masque 255.255.0.0 et aucune passerelle ; passerelle hors réseau signalée (confirmation).
- **Localhost** : `ping localhost`, `127.x.x.x` ou sa propre adresse répondent localement (pastille verte). Les adresses localhost, APIPA, multidiffusion et 0.x.x.x ne sont jamais routées par un routeur.
- **APIPA** : un client DHCP sans réponse de serveur s'attribue une adresse 169.254.x.y/16 libre, sans passerelle (remplacée dès qu'un serveur DHCP répond).
- **Routeur, configuration WAN** : case « Obtenir une IP publique fictive » — attribue une adresse publique, son masque et sa passerelle (verrouillés) pour que le ping vers la zone Internet aboutisse ; la case est sauvegardée.
- **Pastilles verte/rouge sur tous les objets** : un ping réussi affiche une pastille verte sur l'objet atteint, un échec (délai dépassé, réseau injoignable, adresse refusée) une pastille rouge ; au-dessus des étiquettes de groupe.
- **Couleurs des liens** : jaune = Wi-Fi, vert = LAN, orange = WAN (port WAN d'un routeur ou zone Internet).
- **Menu moderne grisé** quand il est rétracté.
- **Épuration du code** : suppression du code mort (≈190 lignes de blocs commentés et 16 fonctions jamais appelées).

## 2.2.0
- **Ping vers la zone Internet : retour visuel** — réussite = ondes et halo verts autour du nuage avec une pastille « ✓ Ping réussi · adresse » ; échec = ondes rouges et pastille « ✗ Ping échoué · adresse » (par exemple routeur sans adresse IP fictive côté WAN, zone non reliée, ou adresse absente de la liste du nuage). Vaut aussi pour le traceroute.
- **Menu moderne par défaut**, à moitié caché sous l'en-tête : il glisse vers le bas au survol (ou quand une carte est ouverte) pour apparaître en entier, et remonte quand il est inactif. Le choix classique/moderne reste mémorisé via l'interrupteur.

## 2.1.0
- **Création automatique de groupe** : déplacer un objet sur un autre objet (tous deux hors groupe) crée un groupe, avec un nom aléatoire (« Groupe 123 »).
- **Renommage direct par double clic gauche** (comme le standard) : double clic sur l'étiquette d'un groupe ou sur le nom d'un objet → saisie directe sur place (Entrée valide, Échap annule). Le déplacement du groupe par son étiquette est conservé ; double clic sur l'icône d'un groupe replié = le déplier.
- **Zone Internet** (nuage, menu « Autre ») : seuls les routeurs peuvent la relier, sans limite de connexions. Fenêtre de configuration pour ajouter/supprimer des sites ou adresses IP fictifs (par défaut `Google.com` et `8.8.8.8`) ; ping/traceroute par IP ou par nom.
- **Menu moderne** : barre flottante arrondie sous les outils de zoom, avec cartes déroulantes. Un interrupteur à côté du mode sombre bascule entre menu classique et menu moderne (choix mémorisé).

## 2.0.3
- **Colonne de boutons sur le côté droit des objets** (survolés ou sélectionnés) : configuration (le menu de l'objet, qui remplace l'ancien petit carré du coin supérieur droit, supprimé), lien (prise RJ45) en dessous, puis diagnostic réseau (uniquement pour les objets qui ont une adresse IP). Infobulle sur chaque bouton.

## 2.0.2
- **Marge en haut de la zone de travail** : les objets et les noms de groupes ne peuvent plus passer sous l'en-tête (ils restaient inaccessibles). La marge s'applique au déplacement d'un objet, d'une sélection ou d'un groupe, à la création/dépôt d'un objet et à l'ouverture d'un fichier (le réseau est décalé d'un bloc si besoin). Relâcher le bouton au-dessus de l'en-tête termine maintenant correctement le déplacement.
- **Prise RJ45** : un petit bouton en forme de prise RJ45 apparaît sur le côté droit d'un objet (survolé ou sélectionné). Il lance la création d'un lien, comme « Créer un lien » du menu.
- **Sortir un objet d'un groupe** : clic droit maintenu sur l'objet puis déplacement à l'extérieur du groupe (relâché dans le cadre, il reste dans le groupe). Une infobulle l'indique au survol d'un objet appartenant à un groupe. Le clic droit simple ouvre toujours le menu de l'objet.

## 2.0.1
- **Groupe replié : l'espace est libéré.** Seule l'icône G (avec son nom et son bouton « + ») occupe la zone de travail ; l'ancien cadre est libre. Un nouvel objet qui apparaît ou qu'on dépose dans cet espace reste visible et ne disparaît plus dans le groupe (on rejoint un groupe replié en déposant l'objet sur son icône G).
- **Dépliage : la place est réorganisée.** Le groupe retrouve toute sa place et les objets ou groupes voisins sont poussés pour éviter tout chevauchement.
- **Plus de collisions sur la zone de travail** : objets et groupes ne se chevauchent plus. Quand on dépose, crée ou déplie quelque chose, ce qu'il touche est poussé (en cascade), avec un petit espace entre les éléments ; le haut et la gauche de la zone ne sont jamais dépassés. Les objets d'un même groupe s'écartent aussi les uns des autres. Les nouveaux objets apparaissent dans une zone réellement libre.

## 2.0.0
- **Ordinateur portable** (nouvelle icône) : il ne fonctionne qu'avec une carte Wi-Fi. Il se relie uniquement à un emplacement Wi-Fi d'une borne (profil *Connexion Wi-Fi* : SSID + mot de passe) ; un lien par câble est refusé avec un message. Les **ordinateurs et les serveurs ne fonctionnent plus qu'en réseau câblé** (plus de connexion Wi-Fi). Les imprimantes réseau gardent le choix câble ou Wi-Fi.
- **Anciens fichiers** : un ordinateur qui était relié en Wi-Fi est converti automatiquement en portable à l'ouverture (rien à refaire).
- **Menu « Bibliothèque d'objets » en sous-menus** par type d'appareil : Ordinateurs (ordinateur, portable), Serveurs (DHCP, DNS, Web), Switchs, Routeurs, Wi-Fi (borne) et Imprimantes. Le glisser-déposer vers la zone de travail fonctionne toujours.
- **Infos IP avec la passerelle** : pour les ordinateurs, portables et serveurs, la fenêtre « Modifier les infos IP » contient maintenant, dans cet ordre : adresse IP, masque, passerelle, DNS 1, DNS 2. L'entrée « Modifier les passerelles » disparaît du menu de ces objets. Elle est conservée pour les routeurs (routes statiques), les imprimantes et les bornes Wi-Fi, qui n'ont pas ce champ.
- **Groupes repliables** : un bouton « − » sur l'étiquette du groupe le replie en une seule icône marquée d'un grand **G** (nom du groupe et nombre d'équipements dessous). Les liens vers l'extérieur restent tracés vers l'icône ; les liens internes disparaissent. Bouton « + » ou double-clic sur l'icône pour déplier ; glisser l'icône déplace tout le groupe. L'état replié est enregistré dans le fichier .json (`collapsedGroups`).

## 1.9.0
- **Ascenseurs qui tremblaient** (surtout après un zoom) : la zone de travail dépassait la fenêtre de quelques fractions de pixel (arrondi par excès), ce qui faisait apparaître puis disparaître les barres de défilement en boucle. Elle est maintenant arrondie par défaut ; vérifié à plusieurs tailles de fenêtre, densités d'écran (100 à 175 %) et niveaux de zoom.
- **Outils dans l'en-tête** : animation, zoom, mode sombre et sauvegarde/restauration sont remontés dans la barre du titre (sans barre de titre propre), à droite du titre ; les nouveaux objets apparaissent sous l'en-tête.
- **Clic droit dans une zone vide** : menu « Demande Infos DHCP » (tous les objets, l'un après l'autre) et « Résolution DNS » (nom de domaine demandé, tous les postes l'un après l'autre). Les objets en adresse IP fixe sont ignorés pour le DHCP ; la progression s'affiche en bas de l'écran.
- **Connexion GitHub par jeton supprimée** (fenêtre, jeton, mentions dans l'interface). « Vérifier les mises à jour » redevient simple ; `Mettre-a-jour.bat` / `mettre-a-jour.sh` n'ont plus de jeton (dépôt lu dans `js/Globals.js`).
- **Langue Euskara supprimée** (anglais, espagnol et français restent).

## 1.8.0
- **Sauvegarde / restauration** : deux icônes à droite du mode sombre — disquette (sauvegarder la simulation en .json) et flèche (restaurer depuis un .json).
- **Glisser-déposer d'un fichier .json** depuis l'explorateur de fichiers sur la page : la simulation s'ouvre (confirmation si une simulation est déjà en cours, refus des fichiers non .json).
- **Mise à jour des fichiers locaux** : nouveaux scripts `Mettre-a-jour.bat` (Windows, PowerShell) et `mettre-a-jour.sh` (Linux / macOS). Ils comparent les versions, sauvegardent les fichiers actuels dans `_sauvegarde/`, téléchargent la nouvelle version et remplacent les fichiers locaux.
- *(La connexion par jeton prévue en 1.8.0 a été retirée en 1.9.0.)*
- Menu À propos : bouton « Mettre à jour les fichiers locaux » (mode d'emploi et lien vers le zip de la dernière version).

## 1.7.0
- **Changer un objet de groupe** : en glissant un objet (ou une sélection) dans le cadre d'un autre groupe, il prend le nom de ce groupe. Le cadre d'accueil est mis en évidence pendant le déplacement ; un simple clic ne change rien.
- **Borne Wi-Fi : adressage du LAN** : adresse IP de gestion (IP, masque, DNS, passerelles) modifiable via « Modifier les infos IP - LAN », affichée sur le libellé (LAN : …) et sauvegardée. La borne répond au ping (filaire et Wi-Fi) et reste un pont transparent même si son adresse est dans un autre réseau. Les anciens fichiers se chargent sans adresse.
- **Clic droit** sur un équipement ou un lien : il est sélectionné et son menu de configuration et d'options s'ouvre au niveau du curseur.
- Les menus d'objets s'affichent au bon endroit quand le menu principal est épinglé.

## 1.6.0
- **Multi-sélection** : lasso à la souris dans l'espace vide, Ctrl/Maj + clic pour ajouter ou retirer un équipement, Ctrl + A pour tout sélectionner ; l'ensemble se déplace d'un seul geste (liens et libellés suivent).
- **Groupes** : un clic sur l'étiquette d'un groupe sélectionne tous ses objets ; la faire glisser déplace tout le groupe.
- **Copier / coller au clavier** : Ctrl + C, Ctrl + X, Ctrl + V, Ctrl + D (dupliquer), Suppr, Échap. Les copies reçoivent de nouveaux identifiants et de nouvelles adresses MAC (IP statiques retirées pour éviter les doublons) ; les liens entre objets copiés sont conservés.
- **Menu épinglable** : bouton « épingle » dans le titre ; le menu reste ouvert, la zone de travail et les contrôles se décalent à droite ; l'état est mémorisé. Le bouton burger le désépingle.
- **Glisser-déposer** des objets de la bibliothèque (menu) directement sur la zone de travail ; le clic simple ajoute toujours l'objet.
- **Mode sombre** : interrupteur à côté du zoom (interface, canevas, libellés) ; l'état est mémorisé.
- Textes traduits (français, espagnol, basque).

## 1.5.3
- Fenêtre de sauvegarde : le bouton « Parcourir… » est retiré (il n'est pas disponible dans Firefox) ; « Sauvegarder » télécharge le fichier, et le navigateur propose le dossier s'il est réglé sur « Toujours demander où enregistrer les fichiers ».

## 1.5.2
- Message d'aide de « Parcourir… » adapté au navigateur (Brave, Firefox, Chrome/Edge/Opera) quand le choix du dossier n'est pas disponible, avec le réglage « Demander où enregistrer chaque fichier ».

## 1.5.1
- « Parcourir… » : les erreurs du sélecteur de dossier ne sont plus ignorées en silence ; un message indique la cause (nom de l'erreur) et le fichier est enregistré dans le dossier de téléchargements. Seconde tentative sans filtre de type si le navigateur refuse le premier appel. Même message si l'écriture dans le fichier choisi échoue.

## 1.5.0
- Fenêtre de sauvegarde : titre et bouton **Sauvegarder** (au lieu de « Télécharger ») et nouveau bouton **Parcourir…** pour choisir le dossier et le nom du fichier (Chrome, Edge ; sous Firefox, le fichier va dans le dossier de téléchargements, avec un message qui explique l'option « Toujours demander où enregistrer »).
- **Zone de travail dynamique** : elle s'agrandit quand on éloigne un objet du bord et se réduit quand il revient (plus de blocage horizontal ou vertical) ; la page défile automatiquement quand on approche le bord en déplaçant un objet.
- **Zoom** : boutons − / + (30 % à 300 %, clic sur le pourcentage = 100 %, Ctrl + molette), à droite des contrôles d'animation ; le zoom est mémorisé.
- Contrôles d'animation et de zoom **harmonisés** : fenêtres compactes de même hauteur (~66 px au lieu de ~120 px), côte à côte, fixes à l'écran.
- L'en-tête (menu burger, titre) est maintenant fixe à l'écran, indépendant du défilement et du zoom.

## 1.4.0
- **Sauvegarde automatique** : le réseau est conservé dans le navigateur et restauré au rechargement de la page (plus de perte du travail). Menu Gestion → « Nouveau réseau » pour repartir de zéro.
- **Vérifier les mises à jour** corrigé : à défaut de release GitHub, utilise la dernière étiquette (tag) puis la version du `package.json` de la branche `main`.
- **Switchs 8, 16, 24 et 48 ports** (remplace « Ajouter un switch ») : ports nommés « Port n », libellé « n ports · k actifs », fenêtre **Ports et table MAC** (état des ports, appareil connecté, adresses MAC apprises, vider la table), **arrêt / remise en service d'un port** (shutdown), liste des ports en colonnes dans la fenêtre de création de lien.

## 1.3.0
- Toutes les fenêtres se dimensionnent automatiquement selon leur contenu (plus de hauteur fixe : champs et boutons ne se chevauchent plus) et restent centrées et entièrement visibles, même si le contenu change (ex. fenêtre de l'imprimante) ou si le navigateur est redimensionné.
- Fenêtres plus lisibles : texte 15 px, libellés en gras alignés, champs plus grands, boutons plus larges, tableaux aérés.
- Groupes : le cadre en pointillés englobe désormais la totalité des objets **avec leur étiquette** (nom, adresses, état) ; le nom du groupe est légèrement détaché au-dessus du cadre, sur une étiquette.

## 1.2.0
- Nouveau jeu d'icônes SVG aux couleurs de v3i.fr (équipements, enveloppes, actions) : `img/v3i/`.
- Libellés plus lisibles : noms, adresses IP et valeurs en gras et plus grands, sur fond blanc ; texte des messages plus grand.
- Les nouveaux objets apparaissent juste à gauche de la fenêtre des contrôles d'animation (décalage automatique si la place est prise).
- Nouvel équipement **imprimante réseau** : impression RAW/JetDirect (TCP 9100), file d'attente, consommables (papier, toner), compteurs, hors ligne, page d'administration HTTP, ping/DHCP/DNS ; menu « Imprimer un document » sur les ordinateurs.
- Nouvel équipement **borne Wi-Fi** : pont de niveau 2 (port LAN + 8 emplacements radio), SSID, sécurité (ouverte / WPA2 / WPA3), mot de passe, bande 2,4 / 5 GHz, canal, détection des interférences de canal, liste des stations ; profil Wi-Fi sur les ordinateurs et imprimantes ; liens radio en pointillés.
- Lien GitHub renseigné pour la vérification des mises à jour.

## 1.1.0
- Nouveau visuel inspiré de v3i.fr, menu burger à sous-menus (Gestion, Bibliothèque d'objets, Langues, À propos).

## 1.0.0
- Corrections de bugs, durcissement de sécurité, langue française, optimisation Firefox.
