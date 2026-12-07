# ROKHOU CINEMA — Design System

## Vibe
- Cinéma nocturne : salle obscure, projecteur à arc, rideau de velours. Surfaces noires mates, lumière dorée rasante, affiches en grand format.

## Color
- Primary: #E8B44A
- On Primary: #0B0D12
- Accent: #B93A3A
- On Accent: #FFFFFF
- Background: #08090D
- Foreground: #F2F0EB
- Muted: #1A1D25
- Border: #23262F
- Secondary: #14161D

## Typography
- Heading: Tajawal (family: 'Tajawal', weight: 700, url: https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap)
- Body: IBM Plex Sans Arabic (family: 'IBM Plex Sans Arabic', weight: 400, url: https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap)

## Visual Language
- Core visual signature: « lumière de projecteur » — un halo radial doux en Primary derrière l'élément focalisé, et un filet doré de 1px qui souligne le bord supérieur de la carte active ; les affiches portent un dégradé noir montant pour que les titres reposent dans l'obscurité.
- Material & depth: surfaces noires mates, aucune ombre portée ; la profondeur vient des voiles superposés sur les visuels et d'une bordure de 1px qui s'éclaire au focus.
- Containers & buttons: les cartes sont des plaques d'image sans bordure avec voile ; les boutons sont typographiques avec un contour doré fin ; un seul bouton Primary plein par écran, réservé à l'action principale.
- Layout rhythm: rails d'affiches denses séparés par de larges respirations verticales ; l'or n'apparaît que sur les anneaux de focus, la navigation active, les barres de progression et un CTA par écran.

## Animation
- Entrance: les rails d'affiches apparaissent en fondu + translation de 12px, 520ms ease-out, décalés de 40ms par carte.
- Interaction: le focus porte la carte à 1.04 en 180ms ease-out et allume son filet doré.
- Scroll / transition: changement de route en fondu croisé de 240ms ; la toile de fond de l'accueil se fond toutes les 60s.

## Forbidden
- Pas de dégradés violet-bleu ni de panneaux glassmorphism.
- Pas d'emoji comme icônes, pas de logos de plateformes imités en CSS.
- Pas de grands aplats saturés — l'or reste sur les filets, les anneaux de focus et un seul CTA.

## Additional Notes
- Toute la copie visible est en arabe (RTL) par défaut, avec bascule français et anglais.
- Les affiches et toiles de fond doivent être de vraies images, jamais des aplats de couleur.
- Navigation clavier complète (flèches, Entrée, Retour) pour l'usage télécommande.
