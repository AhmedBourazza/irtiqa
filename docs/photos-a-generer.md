# Photos à générer — Irtiqa

Remplace chaque fichier dans `apps/mobile/assets/images/` en gardant **exactement le même nom** : aucun code à changer.

## Règles communes

- **Format** : JPEG, qualité ~80, **moins de 250 Ko**, profil sRGB.
- **Style** : jeune et vibrant, couleurs saturées (émeraude, menthe, soleil doré, lavande, pêche), lumière douce et cinématique, léger grain. Rien de sombre ni de triste.
- **Interdits** :
  - aucun visage reconnaissable ;
  - aucun texte, logo, filigrane ou écriture arabe générée (elle sort souvent fausse) ;
  - aucun verset inventé sur des objets.
- **Composition** : l'image est recadrée au centre (mode *cover*).
  - Garde le sujet dans le **tiers central**.
  - Le **haut** reste calme : bouton retour par-dessus.
  - Le **bas** reste assez uni : titre blanc par-dessus, sous un dégradé sombre.
- **Lieux saints** (Kaaba, Médine) : une image générée risque des détails faux (portes, calligraphie, minarets). Pour `kaaba`, `makkah-arch`, `dhuhr` et `asr`, garde de vraies photos sous licence, ou passe à des scènes non identifiables.

## Tailles

| Usage | Taille à générer | Ratio |
|---|---|---|
| En-tête d'écran (« Hero », 150 à 300 pt de haut) | **1600 × 1200** | 4:3 |
| Ambiance de prière (en-tête de l'accueil, ~390 × 350 pt) | **1440 × 1200** | 6:5 |
| Carte verticale de l'accueil (290 × 250 pt) | **1200 × 1080** | ~10:9 |
| Onboarding (grand visuel) | **1080 × 1350** | 4:5 |

## Liste des photos

| Fichier | Taille | Où dans l'app | Prompt de génération |
|---|---|---|---|
| `fajr.jpg` | 1440 × 1200 | Accueil (avant Fajr), journal de shukr, questionnaire | Dunes de sable à l'aube, ciel dégradé rose-pêche vers bleu clair, premier rayon de soleil doré à l'horizon, croissant de lune pâle, ambiance calme et pleine d'espoir |
| `dhuhr.jpg` | 1440 × 1200 | Accueil (avant Dhuhr), carte de proposition | Cour de mosquée blanche en plein midi, ciel bleu vif, ombres nettes, arches et colonnes, lumière franche et lumineuse |
| `asr.jpg` | 1440 × 1200 | Accueil (avant Asr), carte de proposition | Dôme et minaret en fin d'après-midi, lumière dorée rasante, ciel bleu turquoise, longues ombres chaudes |
| `maghrib.jpg` | 1440 × 1200 | Accueil (avant Maghrib), choix de l'onboarding | Silhouette de mosquée au coucher du soleil, ciel orange, magenta et violet, reflets dans un bassin d'eau |
| `isha.jpg` | 1440 × 1200 | Accueil (avant Isha), check-in du soir | Mosquée illuminée la nuit, ciel bleu nuit profond plein d'étoiles, lanternes chaudes, ambiance sereine |
| `makkah-arch.jpg` | 1080 × 1350 | Carte de profil (onboarding), accueil | Vue à travers une grande arche ornée vers une ville sainte lumineuse au loin, lumière dorée (vraie photo recommandée) |
| `kaaba.jpg` | 1600 × 1200 | Écran Qibla | La Kaaba vue de haut, foule floue en mouvement (vraie photo recommandée). Alternative générée : une boussole dorée sur un tapis de prière vert émeraude |
| `quran.jpg` | 1600 × 1200 | Onglet Coran | Mushaf ouvert sur un support en bois (rehal), lumière chaude de fenêtre, fond flou vert émeraude, pages sans texte lisible |
| `quran-window.jpg` | 1200 × 1080 | Carte « verset du jour » | Coran fermé près d'une fenêtre ensoleillée, rideau léger, plante verte, rayons de lumière, tons crème et doré |
| `tasbih.jpg` | 1600 × 1200 | Écran tasbih (en-tête bas, 150 pt) | Gros plan d'un chapelet (tasbih) en perles vert menthe et dorées dans une main, fond flou lumineux, sans visage |
| `path-flowers.jpg` | 1600 × 1200 | Onglet Objectifs | Petit chemin qui monte entre des fleurs colorées vers une colline ensoleillée, idée de progression pas à pas |
| `forest-path.jpg` | 1600 × 1200 | Mes défis, carte des objectifs | Sentier en forêt avec rayons de soleil à travers les arbres, verts vifs, sensation de calme et d'intimité |
| `dome-ceiling.jpg` | 1600 × 1200 | Assistant | Plafond de coupole vu d'en bas, motifs géométriques islamiques turquoise et or, symétrie parfaite |
| `mountain-trail.jpg` | 1600 × 1200 | Statistiques, carte des objectifs | Randonneur de dos (silhouette, sans visage) au sommet d'une montagne au lever du soleil, mer de nuages, idée de victoire |
| `arch-minaret.jpg` | 1600 × 1200 | Profil | Minaret élancé encadré par une arche, ciel bleu vif, tons sable et émeraude |
| `arches-light.jpg` | 1600 × 1200 | Onglet Prières | Enfilade d'arches dans une galerie de mosquée, rayons de lumière dorée au sol, sol en marbre clair |
| `night-minaret.jpg` | 1600 × 1200 | Calendrier hégirien | Minaret la nuit sous un grand croissant de lune, ciel étoilé violet et bleu nuit |
| `suleymaniye.jpg` | 1080 × 1350 | Écran de bienvenue, Mes badges | Grande mosquée à coupoles au lever du soleil, ciel dégradé vif, oiseaux qui s'envolent, énergie positive |
| `misty-pines.jpg` | 1600 × 1200 | Écran d'aide, refus (âge) | Forêt de pins dans une brume douce, lumière apaisante, tons vert sauge et bleu clair (doit rester très calme) |
| `mihrab.jpg` | 1200 × 1080 | Carte « hadith du jour » | Mihrab orné de zellige vert et or, lumière douce, symétrie, sans calligraphie lisible |
| `interior.jpg` | 1600 × 1200 | À propos, FAQ | Intérieur de mosquée lumineux, tapis rouge et vert, lustres, grandes fenêtres, ambiance accueillante |

Après remplacement, mets à jour `assets/images/CREDITS.md` (source et licence de chaque image).
