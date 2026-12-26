// Common nouns, one meaning a line: Spanish|French|English|Norwegian|Italian|Swedish|German. After a
// noun (not in English): m, f or n for its gender, c for the Swedish common gender (en), p for a noun
// that only exists in the plural, b for the same word in both genders, x for a masculine noun that
// also has a feminine form (amigo, amiga; Lehrer, Lehrerin). A Norwegian, Swedish or German cell
// without a letter is an explanation, not a word of the list. Written by Claude for this app.
export const NOUNS = `
tiempo m|temps m|time|tid f|tempo m|tid c|Zeit f
tiempo m|temps m|weather|vær n|tempo m|väder n|Wetter n
vez f|fois f|time|gang m|volta f|gång c|Mal n
año m|an m, année f|year|år n|anno m|år n|Jahr n
mes m|mois m|month|måned m|mese m|månad c|Monat m
semana f|semaine f|week|uke f|settimana f|vecka c|Woche f
día m|jour m, journée f|day|dag m|giorno m, giornata f|dag c|Tag m
hora f|heure f|hour|time m|ora f|timme c|Stunde f
hora f|heure f|time|klokkeslett n|ora f|klockslag n|Uhrzeit f
minuto m|minute f|minute|minutt n|minuto m|minut c|Minute f
segundo m|seconde f|second|sekund n|secondo m|sekund c|Sekunde f
momento m|moment m|moment|øyeblikk n|momento m|ögonblick n|Moment m, Augenblick m
rato m|moment m|while|stund m|momento m|stund c|Weile f
instante m|instant m|instant|øyeblikk n|istante m|ögonblick n|Augenblick m
siglo m|siècle m|century|århundre n|secolo m|århundrade n, sekel n|Jahrhundert n
década f|décennie f|decade|tiår n|decennio m|årtionde n|Jahrzehnt n
época f|époque f|era, period|epoke m, tid f|epoca f, era f|epok c, tid c|Epoche f, Zeit f
mañana f|matin m, matinée f|morning|morgen m|mattina f, mattino m|morgon c|Morgen m
mediodía m|midi m|noon|klokken tolv, midt på dagen|mezzogiorno m|mitt på dagen|Mittag m
tarde f|après-midi m|afternoon|ettermiddag m|pomeriggio m|eftermiddag c|Nachmittag m
noche f|soir m, soirée f|evening|kveld m|sera f, serata f|kväll c|Abend m
noche f|nuit f|night|natt f|notte f|natt c|Nacht f
medianoche f|minuit m|midnight|midnatt m|mezzanotte f|midnatt c|Mitternacht f
madrugada f|petit matin m|early morning|grytidlig morgen|primo mattino m|tidig morgon|früher Morgen
fin de semana m|week-end m|weekend|helg f|fine settimana m|helg c|Wochenende n
lunes m|lundi m|Monday|mandag m|lunedì m|måndag c|Montag m
martes m|mardi m|Tuesday|tirsdag m|martedì m|tisdag c|Dienstag m
miércoles m|mercredi m|Wednesday|onsdag m|mercoledì m|onsdag c|Mittwoch m
jueves m|jeudi m|Thursday|torsdag m|giovedì m|torsdag c|Donnerstag m
viernes m|vendredi m|Friday|fredag m|venerdì m|fredag c|Freitag m
sábado m|samedi m|Saturday|lørdag m|sabato m|lördag c|Samstag m, Sonnabend m
domingo m|dimanche m|Sunday|søndag m|domenica f|söndag c|Sonntag m
enero m|janvier m|January|januar m|gennaio m|januari c|Januar m
febrero m|février m|February|februar m|febbraio m|februari c|Februar m
marzo m|mars m|March|mars m|marzo m|mars c|März m
abril m|avril m|April|april m|aprile m|april c|April m
mayo m|mai m|May|mai m|maggio m|maj c|Mai m
junio m|juin m|June|juni m|giugno m|juni c|Juni m
julio m|juillet m|July|juli m|luglio m|juli c|Juli m
agosto m|août m|August|august m|agosto m|augusti c|August m
septiembre m|septembre m|September|september m|settembre m|september c|September m
octubre m|octobre m|October|oktober m|ottobre m|oktober c|Oktober m
noviembre m|novembre m|November|november m|novembre m|november c|November m
diciembre m|décembre m|December|desember m|dicembre m|december c|Dezember m
primavera f|printemps m|spring|vår m|primavera f|vår c|Frühling m, Frühjahr n
verano m|été m|summer|sommer m|estate f|sommar c|Sommer m
otoño m|automne m|autumn, fall|høst m|autunno m|höst c|Herbst m
invierno m|hiver m|winter|vinter m|inverno m|vinter c|Winter m
estación f|saison f|season|årstid f|stagione f|årstid c|Jahreszeit f
temporada f|saison f|season|sesong m|stagione f|säsong c|Saison f
fecha f|date f|date|dato m|data f|datum n|Datum n
calendario m|calendrier m|calendar|kalender m|calendario m|kalender c|Kalender m
futuro m|avenir m, futur m|future|framtid f|futuro m|framtid c|Zukunft f
pasado m|passé m|past|fortid f|passato m|förflutet n|Vergangenheit f
presente m|présent m|present|nåtid f|presente m|nutid c|Gegenwart f
principio m|début m|beginning, start|begynnelse m, start m|inizio m|början c, start c|Anfang m, Beginn m
principio m|principe m|principle|prinsipp n|principio m|princip c|Prinzip n
fin m, final m|fin f|end|slutt m|fine f|slut n|Ende n, Schluss m
edad f|âge m|age|alder m|età f|ålder c|Alter n
cumpleaños m|anniversaire m|birthday|bursdag m|compleanno m|födelsedag c|Geburtstag m
aniversario m|anniversaire m|anniversary|jubileum n, årsdag m|anniversario m|årsdag c, jubileum n|Jahrestag m, Jubiläum n
fiesta f|fête f|party|fest m|festa f|fest c|Party f, Feier f
fiesta f, día festivo m|jour férié m|public holiday|helligdag m|giorno festivo m|helgdag c|Feiertag m
vacaciones f|vacances f|holiday, vacation|ferie m|vacanze f, ferie f|semester c, lov n|Ferien p, Urlaub m
Navidad f|Noël m|Christmas|jul f|Natale m|jul c|Weihnachten n
persona f|personne f|person|person m|persona f|person c|Person f
gente f|gens m|people|folk n|gente f|folk n|Leute p
hombre m|homme m|man|mann m|uomo m|man c|Mann m
mujer f|femme f|woman|kvinne f|donna f|kvinna c|Frau f
mujer f, esposa f|femme f, épouse f|wife|kone f|moglie f|fru c, hustru c|Ehefrau f
marido m, esposo m|mari m, époux m|husband|ektemann m|marito m|man c, make c|Ehemann m
niño x|enfant b|child|barn n|bambino x|barn n|Kind n
hijo m|fils m|son|sønn m|figlio m|son c|Sohn m
hija f|fille f|daughter|datter f|figlia f|dotter c|Tochter f
niño m, chico m|garçon m|boy|gutt m|ragazzo m|pojke c, kille c|Junge m
niña f, chica f|fille f|girl|jente f|ragazza f|flicka c, tjej c|Mädchen n
bebé m|bébé m|baby|baby m|bebè m, neonato x|bebis c|Baby n
joven b|jeune b|young person|ungdom m|giovane b|ungdom c|Jugendliche b
adolescente b|adolescent x|teenager|tenåring m|adolescente b|tonåring c|Teenager m
adulto x|adulte b|adult|voksen m|adulto x|vuxen c|Erwachsene b
anciano x|personne âgée f|elderly person|eldre person|anziano x|äldre person|Senior x
familia f|famille f|family|familie m|famiglia f|familj c|Familie f
padre m|père m|father|far m|padre m|far c, pappa c|Vater m
madre f|mère f|mother|mor f|madre f|mor c, mamma c|Mutter f
padres m|parents m|parents|foreldre p|genitori m|föräldrar p|Eltern p
papá m|papa m|dad|pappa m|papà m|pappa c|Papa m
mamá f|maman f|mum, mom|mamma f|mamma f|mamma c|Mama f
hermano m|frère m|brother|bror m|fratello m|bror c|Bruder m
hermana f|sœur f|sister|søster f|sorella f|syster c|Schwester f
abuelo m|grand-père m|grandfather|bestefar m|nonno m|farfar c, morfar c|Großvater m, Opa m
abuela f|grand-mère f|grandmother|bestemor f|nonna f|farmor c, mormor c|Großmutter f, Oma f
abuelos m|grands-parents m|grandparents|besteforeldre p|nonni m|morföräldrar p, farföräldrar p|Großeltern p
nieto m|petit-fils m|grandson|barnebarn n, sønnesønn m|nipote b|barnbarn n, sonson c|Enkel m
nieta f|petite-fille f|granddaughter|barnebarn n, datterdatter f|nipote b|barnbarn n, dotterdotter c|Enkelin f
tío m|oncle m|uncle|onkel m|zio m|farbror c, morbror c|Onkel m
tía f|tante f|aunt|tante f|zia f|faster c, moster c|Tante f
primo x|cousin x|cousin|fetter m, kusine f|cugino x|kusin c|Cousin m, Cousine f
sobrino m|neveu m|nephew|nevø m|nipote b|brorson c, systerson c|Neffe m
sobrina f|nièce f|niece|niese f|nipote b|brorsdotter c, systerdotter c|Nichte f
suegro m|beau-père m|father-in-law|svigerfar m|suocero m|svärfar c|Schwiegervater m
suegra f|belle-mère f|mother-in-law|svigermor f|suocera f|svärmor c|Schwiegermutter f
pareja f|couple m|couple|par n|coppia f|par n|Paar n
pareja f|partenaire b|partner|partner m, samboer m|partner b, compagno x|partner c, sambo c|Partner x
novio m|petit ami m|boyfriend|kjæreste m|ragazzo m, fidanzato m|pojkvän c|Freund m
novia f|petite amie f|girlfriend|kjæreste m|ragazza f, fidanzata f|flickvän c|Freundin f
amigo x|ami x|friend|venn m|amico x|vän c, kompis c|Freund x
amistad f|amitié f|friendship|vennskap n|amicizia f|vänskap c|Freundschaft f
enemigo x|ennemi x|enemy|fiende m|nemico x|fiende c|Feind x
vecino x|voisin x|neighbour|nabo m|vicino x|granne c|Nachbar x
compañero x|camarade b|classmate, companion|kamerat m|compagno x|kamrat c|Kamerad x
compañero x, colega b|collègue b|colleague|kollega m|collega b|kollega c|Kollege x
invitado x|invité x|guest|gjest m|ospite b, invitato x|gäst c|Gast m
huésped b|hôte m|guest|gjest m|ospite b|gäst c|Gast m
señor m|monsieur m|gentleman, Mr|herre m|signore m|herre c|Herr m
señora f|dame f|lady|dame m|signora f|dam c|Dame f
boda f|mariage m|wedding|bryllup n|matrimonio m, nozze f|bröllop n|Hochzeit f
matrimonio m|mariage m|marriage|ekteskap n|matrimonio m|äktenskap n|Ehe f
divorcio m|divorce m|divorce|skilsmisse m|divorzio m|skilsmässa c|Scheidung f
nacimiento m|naissance f|birth|fødsel m|nascita f|födelse c|Geburt f
vida f|vie f|life|liv n|vita f|liv n|Leben n
muerte f|mort f|death|død m|morte f|död c|Tod m
infancia f|enfance f|childhood|barndom m|infanzia f|barndom c|Kindheit f
juventud f|jeunesse f|youth|ungdomstid f|gioventù f|ungdom c|Jugend f
vejez f|vieillesse f|old age|alderdom m|vecchiaia f|ålderdom c|Alter n
nombre m|prénom m|first name|fornavn n|nome m|förnamn n|Vorname m
nombre m|nom m|name|navn n|nome m|namn n|Name m
apellido m|nom de famille m|surname|etternavn n|cognome m|efternamn n|Nachname m, Familienname m
cuerpo m|corps m|body|kropp m|corpo m|kropp c|Körper m
cabeza f|tête f|head|hode n|testa f|huvud n|Kopf m
cara f, rostro m|visage m|face|ansikt n|viso m, faccia f, volto m|ansikte n|Gesicht n
pelo m, cabello m|cheveux m|hair|hår n|capelli m|hår n|Haar n
ojo m|œil m|eye|øye n|occhio m|öga n|Auge n
oreja f|oreille f|ear|øre n|orecchio m|öra n|Ohr n
oído m|ouïe f|hearing|hørsel m|udito m|hörsel c|Gehör n
nariz f|nez m|nose|nese f|naso m|näsa c|Nase f
boca f|bouche f|mouth|munn m|bocca f|mun c|Mund m
labio m|lèvre f|lip|leppe f|labbro m|läpp c|Lippe f
diente m|dent f|tooth|tann f|dente m|tand c|Zahn m
lengua f|langue f|tongue|tunge f|lingua f|tunga c|Zunge f
lengua f, idioma m|langue f|language|språk n|lingua f|språk n|Sprache f
cuello m|cou m|neck|hals m|collo m|hals c, nacke c|Hals m
garganta f|gorge f|throat|strupe m, hals m|gola f|strupe c, hals c|Kehle f, Hals m
hombro m|épaule f|shoulder|skulder f|spalla f|axel c, skuldra c|Schulter f
brazo m|bras m|arm|arm m|braccio m|arm c|Arm m
codo m|coude m|elbow|albue m|gomito m|armbåge c|Ellbogen m
mano f|main f|hand|hånd f|mano f|hand c|Hand f
dedo m|doigt m|finger|finger m|dito m|finger n|Finger m
uña f|ongle m|nail|negl m|unghia f|nagel c|Nagel m
pecho m|poitrine f|chest|bryst n|petto m|bröst n|Brust f
espalda f|dos m|back|rygg m|schiena f|rygg c|Rücken m
estómago m|estomac m|stomach|mage m|stomaco m|mage c|Magen m
vientre m, barriga f|ventre m|belly|mage m|pancia f, ventre m|mage c|Bauch m
pierna f|jambe f|leg|bein n|gamba f|ben n|Bein n
rodilla f|genou m|knee|kne n|ginocchio m|knä n|Knie n
pie m|pied m|foot|fot m|piede m|fot c|Fuß m
dedo del pie m|orteil m|toe|tå f|dito del piede m|tå c|Zeh m, Zehe f
piel f|peau f|skin|hud f|pelle f|hud c|Haut f
piel f|cuir m|leather|skinn n|pelle f, cuoio m|läder n, skinn n|Leder n
hueso m|os m|bone|bein n, knokkel m|osso m|ben n|Knochen m
sangre f|sang m|blood|blod n|sangue m|blod n|Blut n
corazón m|cœur m|heart|hjerte n|cuore m|hjärta n|Herz n
cerebro m|cerveau m|brain|hjerne m|cervello m|hjärna c|Gehirn n
pulmón m|poumon m|lung|lunge f|polmone m|lunga c|Lunge f
músculo m|muscle m|muscle|muskel m|muscolo m|muskel c|Muskel m
barba f|barbe f|beard|skjegg n|barba f|skägg n|Bart m
lágrima f|larme f|tear|tåre f|lacrima f|tår c|Träne f
sudor m|sueur f|sweat|svette m|sudore m|svett c|Schweiß m
voz f|voix f|voice|stemme m|voce f|röst c|Stimme f
salud f|santé f|health|helse f|salute f|hälsa c|Gesundheit f
enfermedad f|maladie f|illness, disease|sykdom m|malattia f|sjukdom c|Krankheit f
dolor m|douleur f|pain|smerte m|dolore m|smärta c|Schmerz m
fiebre f|fièvre f|fever|feber m|febbre f|feber c|Fieber n
resfriado m|rhume m|cold|forkjølelse m|raffreddore m|förkylning c|Erkältung f, Schnupfen m
gripe f|grippe f|flu|influensa m|influenza f|influensa c|Grippe f
tos f|toux f|cough|hoste m|tosse f|hosta c|Husten m
herida f|blessure f|wound, injury|sår n, skade m|ferita f|sår n, skada c|Wunde f, Verletzung f
médico x, doctor x|médecin m, docteur m|doctor|lege m|medico m, dottore m|läkare c, doktor c|Arzt m, Ärztin f
enfermero x|infirmier x|nurse|sykepleier m|infermiere x|sjuksköterska c|Krankenpfleger x, Krankenschwester f
paciente b|patient x|patient|pasient m|paziente b|patient c|Patient x
dentista b|dentiste b|dentist|tannlege m|dentista b|tandläkare c|Zahnarzt m, Zahnärztin f
hospital m|hôpital m|hospital|sykehus n|ospedale m|sjukhus n|Krankenhaus n
farmacia f|pharmacie f|pharmacy, chemist's|apotek n|farmacia f|apotek n|Apotheke f
medicamento m|médicament m|medicine|medisin m|farmaco m, medicinale m|läkemedel n, medicin c|Medikament n
medicina f|médecine f|medicine|medisin m|medicina f|medicin c|Medizin f
pastilla f|comprimé m|pill, tablet|tablett m|pastiglia f, pillola f|tablett c|Tablette f, Pille f
receta f|ordonnance f|prescription|resept m|ricetta f|recept n|Rezept n
receta f|recette f|recipe|oppskrift f|ricetta f|recept n|Rezept n
tratamiento m|traitement m|treatment|behandling m|trattamento m, cura f|behandling c|Behandlung f
operación f|opération f|operation|operasjon m|operazione f|operation c|Operation f
vacuna f|vaccin m|vaccine|vaksine m|vaccino m|vaccin n|Impfstoff m
virus m|virus m|virus|virus n|virus m|virus n|Virus n
cáncer m|cancer m|cancer|kreft m|cancro m|cancer c|Krebs m
embarazo m|grossesse f|pregnancy|graviditet m|gravidanza f|graviditet c|Schwangerschaft f
accidente m|accident m|accident|ulykke f|incidente m|olycka c|Unfall m
emergencia f, urgencia f|urgence f|emergency|nødssituasjon m|emergenza f|nödsituation c|Notfall m
ambulancia f|ambulance f|ambulance|ambulanse m|ambulanza f|ambulans c|Krankenwagen m
sueño m|rêve m|dream|drøm m|sogno m|dröm c|Traum m
sueño m|sommeil m|sleep|søvn m|sonno m|sömn c|Schlaf m
hambre f|faim f|hunger|sult m|fame f|hunger c|Hunger m
sed f|soif f|thirst|tørst m|sete f|törst c|Durst m
cansancio m|fatigue f|tiredness|tretthet m|stanchezza f|trötthet c|Müdigkeit f
casa f|maison f|house|hus n|casa f|hus n|Haus n
casa f, hogar m|foyer m|home|hjem n|casa f|hem n|Zuhause n, Heim n
piso m, apartamento m|appartement m|flat, apartment|leilighet m|appartamento m|lägenhet c|Wohnung f
piso m, planta f|étage m|floor|etasje m|piano m|våning c|Stockwerk n, Etage f
suelo m, piso m|sol m|floor|gulv n|pavimento m|golv n|Boden m, Fußboden m
suelo m|sol m|ground, soil|bakke m, jord f|suolo m, terreno m|mark c, jord c|Boden m
edificio m|bâtiment m, immeuble m|building|bygning m|edificio m|byggnad c|Gebäude n
habitación f, cuarto m|chambre f, pièce f|room|rom n|stanza f, camera f|rum n|Zimmer n, Raum m
dormitorio m|chambre f|bedroom|soverom n|camera da letto f|sovrum n|Schlafzimmer n
cocina f|cuisine f|kitchen|kjøkken n|cucina f|kök n|Küche f
cocina f|cuisinière f|cooker, stove|komfyr m|cucina f, fornello m|spis c|Herd m
baño m|salle de bains f|bathroom|bad n|bagno m|badrum n|Badezimmer n, Bad n
baño m, servicio m|toilettes f|toilet|toalett n|bagno m, gabinetto m|toalett c|Toilette f
salón m, sala f|salon m|living room|stue f|soggiorno m, salotto m|vardagsrum n|Wohnzimmer n
comedor m|salle à manger f|dining room|spisestue f|sala da pranzo f|matsal c|Esszimmer n
jardín m|jardin m|garden|hage m|giardino m|trädgård c|Garten m
patio m|cour f|courtyard|gårdsplass m|cortile m|gård c|Hof m
balcón m|balcon m|balcony|balkong m|balcone m|balkong c|Balkon m
terraza f|terrasse f|terrace|terrasse m|terrazza f|terrass c|Terrasse f
garaje m|garage m|garage|garasje m|garage m|garage n|Garage f
sótano m|cave f, sous-sol m|basement|kjeller m|cantina f, seminterrato m|källare c|Keller m
techo m, tejado m|toit m|roof|tak n|tetto m|tak n|Dach n
techo m|plafond m|ceiling|tak n|soffitto m|tak n|Decke f
pared f|mur m|wall|vegg m|parete f|vägg c|Wand f
muro m|mur m|wall|mur m|muro m|mur c|Mauer f
puerta f|porte f|door|dør f|porta f|dörr c|Tür f
puerta f|portail m|gate|port m|cancello m|grind c, port c|Tor n
ventana f|fenêtre f|window|vindu n|finestra f|fönster n|Fenster n
escalera f|escalier m|stairs|trapp f|scala f|trappa c|Treppe f
escalera f|échelle f|ladder|stige m|scala f|stege c|Leiter f
ascensor m|ascenseur m|lift, elevator|heis m|ascensore m|hiss c|Aufzug m, Fahrstuhl m
llave f|clé f|key|nøkkel m|chiave f|nyckel c|Schlüssel m
entrada f|entrée f|entrance|inngang m|entrata f, ingresso m|ingång c, entré c|Eingang m
entrada f|billet m|ticket|billett m|biglietto m|biljett c|Eintrittskarte f, Ticket n
salida f|sortie f|exit|utgang m|uscita f|utgång c|Ausgang m, Ausfahrt f
salida f|départ m|departure|avreise m|partenza f|avgång c, avresa c|Abfahrt f, Abreise f
mueble m|meuble m|piece of furniture|møbel n|mobile m|möbel c|Möbelstück n
mesa f|table f|table|bord n|tavolo m, tavola f|bord n|Tisch m
silla f|chaise f|chair|stol m|sedia f|stol c|Stuhl m
sillón m|fauteuil m|armchair|lenestol m|poltrona f|fåtölj c|Sessel m
sofá m|canapé m|sofa|sofa m|divano m|soffa c|Sofa n
cama f|lit m|bed|seng f|letto m|säng c|Bett n
almohada f|oreiller m|pillow|pute f|cuscino m|kudde c|Kissen n
manta f|couverture f|blanket|teppe n|coperta f|filt c, täcke n|Decke f
sábana f|drap m|sheet|laken n|lenzuolo m|lakan n|Bettlaken n
armario m|armoire f, placard m|cupboard, wardrobe|skap n|armadio m|skåp n|Schrank m
estante m|étagère f|shelf|hylle f|scaffale m, mensola f|hylla c|Regal n
cajón m|tiroir m|drawer|skuff m|cassetto m|låda c|Schublade f
escritorio m|bureau m|desk|skrivebord n|scrivania f|skrivbord n|Schreibtisch m
lámpara f|lampe f|lamp|lampe f|lampada f|lampa c|Lampe f
espejo m|miroir m|mirror|speil n|specchio m|spegel c|Spiegel m
alfombra f|tapis m|carpet, rug|teppe n|tappeto m|matta c|Teppich m
cortina f|rideau m|curtain|gardin f|tenda f|gardin c|Vorhang m, Gardine f
reloj m|montre f|watch|armbåndsur n|orologio m|armbandsur n, klocka c|Armbanduhr f, Uhr f
reloj m|horloge f|clock|klokke f|orologio m|klocka c|Uhr f
despertador m|réveil m|alarm clock|vekkerklokke f|sveglia f|väckarklocka c|Wecker m
nevera f, frigorífico m|réfrigérateur m, frigo m|fridge|kjøleskap n|frigorifero m, frigo m|kylskåp n|Kühlschrank m
horno m|four m|oven|ovn m|forno m|ugn c|Ofen m, Backofen m
lavadora f|lave-linge m, machine à laver f|washing machine|vaskemaskin m|lavatrice f|tvättmaskin c|Waschmaschine f
lavavajillas m|lave-vaisselle m|dishwasher|oppvaskmaskin m|lavastoviglie f|diskmaskin c|Spülmaschine f
ducha f|douche f|shower|dusj m|doccia f|dusch c|Dusche f
bañera f|baignoire f|bath, bathtub|badekar n|vasca da bagno f|badkar n|Badewanne f
jabón m|savon m|soap|såpe f|sapone m|tvål c|Seife f
toalla f|serviette f|towel|håndkle n|asciugamano m|handduk c|Handtuch n
servilleta f|serviette f|napkin|serviett m|tovagliolo m|servett c|Serviette f
cepillo m|brosse f|brush|børste m|spazzola f, spazzolino m|borste c|Bürste f
basura f|poubelle f, ordures f|rubbish, garbage|søppel n|spazzatura f, rifiuti m|sopor p, skräp n|Müll m, Abfall m
polvo m|poussière f|dust|støv n|polvere f|damm n|Staub m
alquiler m|loyer m|rent|husleie f|affitto m|hyra c|Miete f
propietario x, dueño x|propriétaire b|owner|eier m|proprietario x|ägare c|Besitzer x, Eigentümer x
habitante b|habitant x|inhabitant|innbygger m|abitante b|invånare c|Einwohner x, Bewohner x
comida f|nourriture f|food|mat m|cibo m|mat c|Essen n
comida f|repas m|meal|måltid n|pasto m|måltid c|Mahlzeit f
desayuno m|petit déjeuner m|breakfast|frokost m|colazione f|frukost c|Frühstück n
almuerzo m, comida f|déjeuner m|lunch|lunsj m|pranzo m|lunch c|Mittagessen n
cena f|dîner m|dinner|middag m|cena f|middag c|Abendessen n
plato m|assiette f|plate|tallerken m|piatto m|tallrik c|Teller m
plato m|plat m|dish|rett m|piatto m|rätt c|Gericht n
postre m|dessert m|dessert|dessert m|dolce m, dessert m|efterrätt c, dessert c|Nachtisch m, Dessert n
vaso m|verre m|glass|glass n|bicchiere m|glas n|Glas n
taza f|tasse f|cup|kopp m|tazza f|kopp c|Tasse f
copa f|verre à pied m|wine glass|stettglass n|calice m|vinglas n|Weinglas n
botella f|bouteille f|bottle|flaske f|bottiglia f|flaska c|Flasche f
cuchillo m|couteau m|knife|kniv m|coltello m|kniv c|Messer n
tenedor m|fourchette f|fork|gaffel m|forchetta f|gaffel c|Gabel f
cuchara f|cuillère f|spoon|skje f|cucchiaio m|sked c|Löffel m
olla f|casserole f|pot|gryte f|pentola f|gryta c, kastrull c|Topf m
sartén f|poêle f|frying pan|stekepanne f|padella f|stekpanna c|Pfanne f
pan m|pain m|bread|brød n|pane m|bröd n|Brot n
mantequilla f|beurre m|butter|smør n|burro m|smör n|Butter f
queso m|fromage m|cheese|ost m|formaggio m|ost c|Käse m
huevo m|œuf m|egg|egg n|uovo m|ägg n|Ei n
leche f|lait m|milk|melk f|latte m|mjölk c|Milch f
agua f|eau f|water|vann n|acqua f|vatten n|Wasser n
café m|café m|coffee|kaffe m|caffè m|kaffe n|Kaffee m
café m|café m|café|kafé m|bar m, caffè m|kafé n|Café n
té m|thé m|tea|te m|tè m|te n|Tee m
zumo m, jugo m|jus m|juice|juice m|succo m|juice c|Saft m
vino m|vin m|wine|vin m|vino m|vin n|Wein m
cerveza f|bière f|beer|øl n|birra f|öl n|Bier n
bebida f|boisson f|drink|drikke m|bevanda f, bibita f|dryck c|Getränk n
hielo m|glace f|ice|is m|ghiaccio m|is c|Eis n
helado m|glace f|ice cream|iskrem m|gelato m|glass c|Eis n
azúcar m|sucre m|sugar|sukker n|zucchero m|socker n|Zucker m
sal f|sel m|salt|salt n|sale m|salt n|Salz n
pimienta f|poivre m|pepper|pepper n|pepe m|peppar c|Pfeffer m
pimiento m|poivron m|pepper|paprika m|peperone m|paprika c|Paprika f
aceite m|huile f|oil|olje m|olio m|olja c|Öl n
vinagre m|vinaigre m|vinegar|eddik m|aceto m|vinäger c, ättika c|Essig m
harina f|farine f|flour|mel n|farina f|mjöl n|Mehl n
arroz m|riz m|rice|ris m|riso m|ris n|Reis m
pasta f|pâtes f|pasta|pasta m|pasta f|pasta c|Nudeln p
sopa f|soupe f|soup|suppe f|zuppa f, minestra f|soppa c|Suppe f
ensalada f|salade f|salad|salat m|insalata f|sallad c|Salat m
carne f|viande f|meat|kjøtt n|carne f|kött n|Fleisch n
carne f|chair f|flesh|kjøtt n|carne f|kött n|Fleisch n
pollo m|poulet m|chicken|kylling m|pollo m|kyckling c|Hähnchen n, Huhn n
cerdo m|porc m|pork|svinekjøtt n|maiale m|fläskkött n|Schweinefleisch n
ternera f|veau m|veal|kalvekjøtt n|vitello m|kalvkött n|Kalbfleisch n
jamón m|jambon m|ham|skinke f|prosciutto m|skinka c|Schinken m
salchicha f|saucisse f|sausage|pølse f|salsiccia f|korv c|Wurst f
pescado m|poisson m|fish|fisk m|pesce m|fisk c|Fisch m
marisco m|fruits de mer m|seafood|skalldyr n|frutti di mare m|skaldjur n|Meeresfrüchte p
verdura f|légume m|vegetable|grønnsak m|verdura f|grönsak c|Gemüse n
patata f, papa f|pomme de terre f|potato|potet m|patata f|potatis c|Kartoffel f
tomate m|tomate f|tomato|tomat m|pomodoro m|tomat c|Tomate f
cebolla f|oignon m|onion|løk m|cipolla f|lök c|Zwiebel f
ajo m|ail m|garlic|hvitløk m|aglio m|vitlök c|Knoblauch m
zanahoria f|carotte f|carrot|gulrot f|carota f|morot c|Karotte f, Möhre f
lechuga f|laitue f|lettuce|salat m|lattuga f|sallad c|Kopfsalat m
pepino m|concombre m|cucumber|agurk m|cetriolo m|gurka c|Gurke f
col f|chou m|cabbage|kål m|cavolo m|kål c|Kohl m
judía f, frijol m|haricot m|bean|bønne f|fagiolo m|böna c|Bohne f
maíz m|maïs m|corn, maize|mais m|mais m|majs c|Mais m
seta f|champignon m|mushroom|sopp m|fungo m|svamp c|Pilz m
fruta f|fruit m|fruit|frukt f|frutta f|frukt c|Obst n, Frucht f
manzana f|pomme f|apple|eple n|mela f|äpple n|Apfel m
naranja f|orange f|orange|appelsin m|arancia f|apelsin c|Orange f, Apfelsine f
plátano m|banane f|banana|banan m|banana f|banan c|Banane f
limón m|citron m|lemon|sitron m|limone m|citron c|Zitrone f
uva f|raisin m|grape|drue f|uva f|druva c|Traube f
fresa f|fraise f|strawberry|jordbær n|fragola f|jordgubbe c|Erdbeere f
pera f|poire f|pear|pære f|pera f|päron n|Birne f
melocotón m|pêche f|peach|fersken m|pesca f|persika c|Pfirsich m
cereza f|cerise f|cherry|kirsebær n|ciliegia f|körsbär n|Kirsche f
nuez f|noix f|nut|nøtt f|noce f|nöt c|Nuss f
pastel m, tarta f|gâteau m|cake|kake f|torta f|tårta c, kaka c|Kuchen m, Torte f
galleta f|biscuit m|biscuit, cookie|kjeks m|biscotto m|kex n, kaka c|Keks m, Plätzchen n
chocolate m|chocolat m|chocolate|sjokolade m|cioccolato m, cioccolata f|choklad c|Schokolade f
caramelo m|bonbon m|sweet, candy|sukkertøy n|caramella f|godis n, karamell c|Bonbon n, Süßigkeit f
miel f|miel m|honey|honning m|miele m|honung c|Honig m
sabor m|goût m|taste, flavour|smak m|sapore m|smak c|Geschmack m
gusto m|goût m|taste|smak m|gusto m|smak c|Geschmack m
olor m|odeur f|smell|lukt f|odore m|lukt c|Geruch m
restaurante m|restaurant m|restaurant|restaurant m|ristorante m|restaurang c|Restaurant n
bar m|bar m|bar|bar m|bar m|bar c|Bar f
camarero x|serveur x|waiter|servitør m|cameriere x|servitör c, kypare c|Kellner x
cocinero x|cuisinier x|cook|kokk m|cuoco x|kock c|Koch m, Köchin f
cuenta f|addition f|bill, check|regning f|conto m|nota c|Rechnung f
cuenta f|compte m|account|konto m|conto m|konto n|Konto n
propina f|pourboire m|tip|tips n|mancia f|dricks c|Trinkgeld n
ropa f|vêtements m|clothes|klær p|vestiti m, abbigliamento m|kläder p|Kleidung f, Kleider p
prenda f|vêtement m|garment|plagg n|capo m, indumento m|plagg n|Kleidungsstück n
camisa f|chemise f|shirt|skjorte f|camicia f|skjorta c|Hemd n
camiseta f|tee-shirt m|T-shirt|T-skjorte f|maglietta f|t-shirt c|T-Shirt n
jersey m|pull m|sweater, jumper|genser m|maglione m|tröja c|Pullover m
chaqueta f|veste f|jacket|jakke f|giacca f|jacka c|Jacke f
abrigo m|manteau m|coat|frakk m, kåpe f|cappotto m|rock c, kappa c|Mantel m
pantalón m|pantalon m|trousers, pants|bukse f|pantaloni m|byxor p|Hose f
vaqueros m|jean m|jeans|jeans m|jeans m|jeans p|Jeans p
falda f|jupe f|skirt|skjørt n|gonna f|kjol c|Rock m
vestido m|robe f|dress|kjole m|vestito m, abito m|klänning c|Kleid n
traje m|costume m|suit|dress m|abito m, completo m|kostym c|Anzug m
zapato m|chaussure f|shoe|sko m|scarpa f|sko c|Schuh m
bota f|botte f|boot|støvel m|stivale m|stövel c|Stiefel m
calcetín m|chaussette f|sock|sokk m|calzino m, calza f|strumpa c, socka c|Socke f
sombrero m|chapeau m|hat|hatt m|cappello m|hatt c|Hut m
gorra f|casquette f|cap|caps m|berretto m|keps c, mössa c|Mütze f
bufanda f|écharpe f|scarf|skjerf n|sciarpa f|halsduk c|Schal m
guante m|gant m|glove|hanske m|guanto m|handske c|Handschuh m
corbata f|cravate f|tie|slips n|cravatta f|slips c|Krawatte f
cinturón m|ceinture f|belt|belte n|cintura f|bälte n, skärp n|Gürtel m
bolsillo m|poche f|pocket|lomme f|tasca f|ficka c|Tasche f
botón m|bouton m|button|knapp m|bottone m|knapp c|Knopf m
gafas f|lunettes f|glasses|briller p|occhiali m|glasögon p|Brille f
joya f|bijou m|jewel|smykke n|gioiello m|smycke n|Schmuckstück n
anillo m|bague f, anneau m|ring|ring m|anello m|ring c|Ring m
bolso m|sac à main m|handbag|håndveske f|borsa f, borsetta f|handväska c|Handtasche f
bolsa f|sac m|bag|pose m, bag m|borsa f, sacchetto m|påse c, väska c|Tüte f, Tasche f
mochila f|sac à dos m|backpack|ryggsekk m|zaino m|ryggsäck c|Rucksack m
maleta f|valise f|suitcase|koffert m|valigia f|resväska c|Koffer m
equipaje m|bagages m|luggage|bagasje m|bagaglio m|bagage n|Gepäck n
cartera f|portefeuille m|wallet|lommebok f|portafoglio m|plånbok c|Brieftasche f, Geldbörse f
paraguas m|parapluie m|umbrella|paraply m|ombrello m|paraply n|Regenschirm m
talla f|taille f|size|størrelse m|taglia f|storlek c|Größe f
tamaño m|taille f|size|størrelse m|dimensione f, grandezza f|storlek c|Größe f
moda f|mode f|fashion|mote m|moda f|mode n|Mode f
tela f|tissu m|cloth, fabric|stoff n|stoffa f, tessuto m|tyg n|Stoff m
algodón m|coton m|cotton|bomull m|cotone m|bomull c|Baumwolle f
lana f|laine f|wool|ull f|lana f|ull c|Wolle f
seda f|soie f|silk|silke m|seta f|siden n, silke n|Seide f
tienda f|magasin m, boutique f|shop, store|butikk m|negozio m|affär c, butik c|Laden m, Geschäft n
tienda f|tente f|tent|telt n|tenda f|tält n|Zelt n
mercado m|marché m|market|marked n|mercato m|marknad c|Markt m
supermercado m|supermarché m|supermarket|supermarked n|supermercato m|mataffär c, snabbköp n|Supermarkt m
panadería f|boulangerie f|bakery|bakeri n|panetteria f, panificio m|bageri n|Bäckerei f
librería f|librairie f|bookshop|bokhandel m|libreria f|bokhandel c|Buchhandlung f
centro comercial m|centre commercial m|shopping centre|kjøpesenter n|centro commerciale m|köpcentrum n|Einkaufszentrum n
cliente b|client x|customer|kunde m|cliente b|kund c|Kunde x
vendedor x|vendeur x|seller, salesperson|selger m|venditore x, commesso x|säljare c|Verkäufer x
comprador x|acheteur x|buyer|kjøper m|acquirente b, compratore x|köpare c|Käufer x
compra f|achat m|purchase|kjøp n|acquisto m|köp n|Kauf m, Einkauf m
venta f|vente f|sale|salg n|vendita f|försäljning c|Verkauf m
rebajas f|soldes m|sales|salg n|saldi m|rea c|Ausverkauf m
precio m|prix m|price|pris m|prezzo m|pris n|Preis m
dinero m|argent m|money|penger p|denaro m, soldi m|pengar p|Geld n
moneda f|pièce f|coin|mynt m|moneta f|mynt n|Münze f
moneda f|monnaie f|currency|valuta m|valuta f|valuta c|Währung f
cambio m|monnaie f|change|vekslepenger p|resto m|växel c|Wechselgeld n
cambio m|changement m|change|endring m|cambiamento m, cambio m|förändring c, ändring c|Veränderung f, Änderung f
billete m|billet m|banknote|pengeseddel m|banconota f|sedel c|Geldschein m
tarjeta f|carte f|card|kort n|carta f, scheda f|kort n|Karte f
banco m|banque f|bank|bank m|banca f|bank c|Bank f
banco m|banc m|bench|benk m|panchina f, panca f|bänk c|Bank f
recibo m|reçu m|receipt|kvittering f|ricevuta f, scontrino m|kvitto n|Quittung f
factura f|facture f|invoice, bill|faktura m|fattura f|faktura c, räkning c|Rechnung f
gasto m|dépense f|expense|utgift f|spesa f|utgift c|Ausgabe f
costo m, coste m|coût m|cost|kostnad m|costo m|kostnad c|Kosten p
deuda f|dette f|debt|gjeld m|debito m|skuld c|Schulden p
préstamo m|prêt m|loan|lån n|prestito m|lån n|Darlehen n, Kredit m
impuesto m|impôt m, taxe f|tax|skatt m|tassa f, imposta f|skatt c|Steuer f
sueldo m, salario m|salaire m|salary, wage|lønn f|stipendio m, salario m|lön c|Gehalt n, Lohn m
ingreso m|revenu m|income|inntekt f|reddito m, entrata f|inkomst c|Einkommen n
beneficio m|bénéfice m|profit|fortjeneste m|profitto m, utile m|vinst c|Gewinn m, Profit m
beneficio m|avantage m|benefit|fordel m|beneficio m, vantaggio m|fördel c|Vorteil m, Nutzen m
riqueza f|richesse f|wealth|rikdom m|ricchezza f|rikedom c|Reichtum m
pobreza f|pauvreté f|poverty|fattigdom m|povertà f|fattigdom c|Armut f
economía f|économie f|economy|økonomi m|economia f|ekonomi c|Wirtschaft f
crisis f|crise f|crisis|krise m|crisi f|kris c|Krise f
negocio m|affaire f|business|forretning m|affare m, affari m|affär c|Geschäft n
empresa f|entreprise f|company, firm|bedrift m, firma n|azienda f, impresa f, ditta f|företag n, firma c|Unternehmen n, Firma f
sociedad f|société f|society|samfunn n|società f|samhälle n|Gesellschaft f
fábrica f|usine f|factory|fabrikk m|fabbrica f|fabrik c|Fabrik f
industria f|industrie f|industry|industri m|industria f|industri c|Industrie f
oficina f, despacho m|bureau m|office|kontor n|ufficio m|kontor n|Büro n
trabajo m|travail m|work|arbeid n|lavoro m|arbete n|Arbeit f
trabajo m, empleo m|emploi m, travail m|job|jobb m|lavoro m, impiego m|jobb n|Job m, Arbeitsplatz m
puesto m|poste m|position|stilling f|posto m, posizione f|tjänst c, befattning c|Stelle f
trabajador x|travailleur x|worker|arbeider m|lavoratore x|arbetare c|Arbeiter x
obrero x|ouvrier x|worker, labourer|arbeider m|operaio x|arbetare c|Arbeiter x
empleado x|employé x|employee|ansatt m|impiegato x, dipendente b|anställd c|Angestellte b, Mitarbeiter x
jefe x|chef m, patron x|boss|sjef m|capo m|chef c|Chef x
jefe x|chef m|chief, head|leder m|capo m|ledare c|Leiter x
director x|directeur x|director, manager|direktør m|direttore x|direktör c|Direktor x
gerente b|gérant x|manager|daglig leder|gestore x|föreståndare c|Geschäftsführer x
secretario x|secrétaire b|secretary|sekretær m|segretario x|sekreterare c|Sekretär x
abogado x|avocat x|lawyer|advokat m|avvocato x|advokat c|Anwalt m, Anwältin f
aguacate m|avocat m|avocado|avokado m|avocado m|avokado c|Avocado f
ingeniero x|ingénieur m|engineer|ingeniør m|ingegnere b|ingenjör c|Ingenieur x
arquitecto x|architecte b|architect|arkitekt m|architetto b|arkitekt c|Architekt x
periodista b|journaliste b|journalist|journalist m|giornalista b|journalist c|Journalist x
escritor x|écrivain m|writer|forfatter m|scrittore x|författare c|Schriftsteller x
autor x|auteur m|author|forfatter m|autore x|författare c|Autor x
actor m|acteur m|actor|skuespiller m|attore m|skådespelare c|Schauspieler m
actriz f|actrice f|actress|skuespillerinne f|attrice f|skådespelerska c|Schauspielerin f
cantante b|chanteur x|singer|sanger m|cantante b|sångare c|Sänger x
músico x|musicien x|musician|musiker m|musicista b|musiker c|Musiker x
artista b|artiste b|artist|kunstner m|artista b|konstnär c|Künstler x
pintor x|peintre m|painter|maler m|pittore x|målare c|Maler x
fotógrafo x|photographe b|photographer|fotograf m|fotografo x|fotograf c|Fotograf x
policía b|policier x|police officer|politibetjent m|poliziotto x|polis c|Polizist x
policía f|police f|police|politi n|polizia f|polis c|Polizei f
bombero x|pompier m|firefighter|brannmann m|pompiere m, vigile del fuoco m|brandman c|Feuerwehrmann m
soldado b|soldat m|soldier|soldat m|soldato x|soldat c|Soldat x
granjero x, agricultor x|agriculteur x|farmer|bonde m|agricoltore x|bonde c, lantbrukare c|Landwirt x, Bauer m
campesino x|paysan x|peasant|bonde m|contadino x|bonde c|Bauer m
pescador x|pêcheur x|fisherman|fisker m|pescatore x|fiskare c|Fischer x
carnicero x|boucher x|butcher|slakter m|macellaio x|slaktare c|Metzger x, Fleischer x
panadero x|boulanger x|baker|baker m|panettiere x, fornaio x|bagare c|Bäcker x
peluquero x|coiffeur x|hairdresser|frisør m|parrucchiere x|frisör c|Friseur x
conductor x|conducteur x|driver|sjåfør m|autista b, conducente b|förare c, chaufför c|Fahrer x
piloto b|pilote m|pilot|pilot m|pilota b|pilot c|Pilot x
científico x|scientifique b|scientist|forsker m|scienziato x|forskare c, vetenskapsman c|Wissenschaftler x
investigador x|chercheur x|researcher|forsker m|ricercatore x|forskare c|Forscher x
experto x|expert x|expert|ekspert m|esperto x|expert c|Experte x
profesión f|profession f, métier m|profession|yrke n|professione f, mestiere m|yrke n|Beruf m
carrera f|carrière f|career|karriere m|carriera f|karriär c|Karriere f
carrera f|course f|race|løp n|corsa f, gara f|lopp n|Rennen n
carrera f|études f|degree|studium n|laurea f|examen c|Studium n
huelga f|grève f|strike|streik m|sciopero m|strejk c|Streik m
sindicato m|syndicat m|trade union|fagforening f|sindacato m|fackförening c|Gewerkschaft f
reunión f|réunion f|meeting|møte n|riunione f|möte n|Besprechung f, Sitzung f
cita f|rendez-vous m|appointment, date|avtale m|appuntamento m|avtalad tid, träff c|Termin m, Verabredung f
cita f|citation f|quotation|sitat n|citazione f|citat n|Zitat n
proyecto m|projet m|project|prosjekt n|progetto m|projekt n|Projekt n
plan m|plan m|plan|plan m|piano m|plan c|Plan m
tarea f|tâche f|task|oppgave f|compito m|uppgift c|Aufgabe f
herramienta f|outil m|tool|verktøy n|attrezzo m, strumento m|verktyg n|Werkzeug n
máquina f|machine f|machine|maskin m|macchina f|maskin c|Maschine f
martillo m|marteau m|hammer|hammer m|martello m|hammare c|Hammer m
clavo m|clou m|nail|spiker m|chiodo m|spik c|Nagel m
tornillo m|vis f|screw|skrue m|vite f|skruv c|Schraube f
cuerda f|corde f|rope|tau n|corda f|rep n|Seil n
escuela f|école f|school|skole m|scuola f|skola c|Schule f
colegio m|école f|school|skole m|scuola f|skola c|Schule f
instituto m|lycée m|secondary school, high school|videregående skole|liceo m, scuola superiore f|gymnasium n|Gymnasium n, weiterführende Schule
universidad f|université f|university|universitet n|università f|universitet n|Universität f, Uni f
clase f|classe f|class|klasse f|classe f|klass c|Klasse f
clase f, lección f|cours m, leçon f|lesson|time m, leksjon m|lezione f|lektion c|Stunde f, Unterricht m
curso m|cours m|course|kurs n|corso m|kurs c|Kurs m
aula f|salle de classe f|classroom|klasserom n|aula f|klassrum n|Klassenzimmer n
asignatura f|matière f|subject|fag n|materia f|ämne n|Fach n
alumno x|élève b|pupil|elev m|alunno x, allievo x|elev c|Schüler x
estudiante b|étudiant x|student|student m|studente x|student c|Student x
maestro x|instituteur x|teacher|lærer m|maestro x, insegnante b|lärare c|Lehrer x
profesor x|professeur m|teacher|lærer m|professore x, insegnante b|lärare c|Lehrer x
profesor x|professeur m|professor|professor m|professore x|professor c|Professor x
examen m|examen m|exam|eksamen m|esame m|tentamen c, examen c|Prüfung f
prueba f|test m, épreuve f|test|prøve m|test m, prova f|prov n|Test m
prueba f|preuve f|proof, evidence|bevis n|prova f|bevis n|Beweis m
nota f|note f|mark, grade|karakter m|voto m|betyg n|Note f
nota f|note f|note|notat n|nota f, appunto m|anteckning c|Notiz f
deberes m|devoirs m|homework|lekser m|compiti m|läxa c|Hausaufgaben p
ejercicio m|exercice m|exercise|øvelse m|esercizio m|övning c|Übung f
pregunta f|question f|question|spørsmål n|domanda f|fråga c|Frage f
respuesta f|réponse f|answer|svar n|risposta f|svar n|Antwort f
error m|erreur f|mistake, error|feil m|errore m, sbaglio m|fel n, misstag n|Fehler m
falta f|faute f|fault, mistake|feil m|errore m, colpa f|fel n|Fehler m
falta f|manque m|lack|mangel m|mancanza f|brist c|Mangel m
libro m|livre m|book|bok f|libro m|bok c|Buch n
cuaderno m|cahier m|notebook|skrivebok f|quaderno m|skrivbok c|Heft n
página f|page f|page|side f|pagina f|sida c|Seite f
hoja f|feuille f|sheet|ark n|foglio m|ark n|Blatt n
hoja f|feuille f|leaf|blad n|foglia f|löv n, blad n|Blatt n
papel m|papier m|paper|papir n|carta f|papper n|Papier n
papel m|rôle m|role|rolle f|ruolo m, parte f|roll c|Rolle f
lápiz m|crayon m|pencil|blyant m|matita f|blyertspenna c|Bleistift m
bolígrafo m|stylo m|pen|penn m|penna f|penna c|Kugelschreiber m, Stift m
pizarra f|tableau m|board|tavle f|lavagna f|tavla c|Tafel f
tijeras f|ciseaux m|scissors|saks f|forbici f|sax c|Schere f
palabra f|mot m|word|ord n|parola f|ord n|Wort n
palabra f|parole f|word, speech|ord n|parola f|ord n|Wort n
frase f, oración f|phrase f|sentence|setning m|frase f|mening c|Satz m
texto m|texte m|text|tekst m|testo m|text c|Text m
letra f|lettre f|letter|bokstav m|lettera f|bokstav c|Buchstabe m
letra f|paroles f|lyrics|sangtekst m|testo m|låttext c|Liedtext m
carta f|lettre f|letter|brev n|lettera f|brev n|Brief m
carta f, menú m|menu m|menu|meny m|menù m|meny c, matsedel c|Speisekarte f, Menü n
diccionario m|dictionnaire m|dictionary|ordbok f|dizionario m, vocabolario m|ordbok c|Wörterbuch n
gramática f|grammaire f|grammar|grammatikk m|grammatica f|grammatik c|Grammatik f
verbo m|verbe m|verb|verb n|verbo m|verb n|Verb n
traducción f|traduction f|translation|oversettelse m|traduzione f|översättning c|Übersetzung f
significado m|sens m, signification f|meaning|betydning m|significato m|betydelse c|Bedeutung f
sentido m|sens m|sense|sans m, mening m|senso m|sinne n, mening c|Sinn m
sentido m|sens m|direction|retning m|senso m|riktning c|Richtung f
educación f|éducation f|education|utdanning f|istruzione f, educazione f|utbildning c|Bildung f, Ausbildung f
enseñanza f|enseignement m|teaching|undervisning f|insegnamento m|undervisning c|Unterricht m
conocimiento m|connaissance f|knowledge|kunnskap m|conoscenza f|kunskap c|Wissen n, Kenntnis f
ciencia f|science f|science|vitenskap m|scienza f|vetenskap c|Wissenschaft f
historia f|histoire f|history|historie m|storia f|historia c|Geschichte f
historia f, cuento m|histoire f, conte m|story|historie m, fortelling m|storia f, racconto m|berättelse c, historia c|Geschichte f, Erzählung f
geografía f|géographie f|geography|geografi m|geografia f|geografi c|Geografie f, Erdkunde f
matemáticas f|mathématiques f|mathematics, maths|matematikk m|matematica f|matematik c|Mathematik f
física f|physique f|physics|fysikk m|fisica f|fysik c|Physik f
química f|chimie f|chemistry|kjemi m|chimica f|kemi c|Chemie f
biología f|biologie f|biology|biologi m|biologia f|biologi c|Biologie f
investigación f|recherche f|research|forskning f|ricerca f|forskning c|Forschung f
investigación f|enquête f|investigation|etterforskning f|indagine f|utredning c, undersökning c|Ermittlung f, Untersuchung f
descubrimiento m|découverte f|discovery|oppdagelse m|scoperta f|upptäckt c|Entdeckung f
invento m|invention f|invention|oppfinnelse m|invenzione f|uppfinning c|Erfindung f
idea f|idée f|idea|idé m|idea f|idé c|Idee f
pensamiento m|pensée f|thought|tanke m|pensiero m|tanke c|Gedanke m
opinión f|opinion f, avis m|opinion|mening m|opinione f, parere m|åsikt c|Meinung f
razón f|raison f|reason|grunn m, fornuft m|ragione f|skäl n, förnuft n|Grund m, Vernunft f
causa f|cause f|cause|årsak m|causa f|orsak c|Ursache f
motivo m|motif m|motive, reason|motiv n, grunn m|motivo m|motiv n, skäl n|Motiv n, Grund m
efecto m|effet m|effect|virkning m|effetto m|effekt c, verkan c|Wirkung f, Effekt m
consecuencia f|conséquence f|consequence|konsekvens m|conseguenza f|konsekvens c, följd c|Folge f, Konsequenz f
resultado m|résultat m|result|resultat n|risultato m|resultat n|Ergebnis n, Resultat n
ejemplo m|exemple m|example|eksempel n|esempio m|exempel n|Beispiel n
problema m|problème m|problem|problem n|problema m|problem n|Problem n
solución f|solution f|solution|løsning m|soluzione f|lösning c|Lösung f
duda f|doute m|doubt|tvil m|dubbio m|tvivel n|Zweifel m
verdad f|vérité f|truth|sannhet m|verità f|sanning c|Wahrheit f
mentira f|mensonge m|lie|løgn m|bugia f, menzogna f|lögn c|Lüge f
secreto m|secret m|secret|hemmelighet f|segreto m|hemlighet c|Geheimnis n
memoria f|mémoire f|memory|hukommelse m|memoria f|minne n|Gedächtnis n
recuerdo m|souvenir m|memory, souvenir|minne n|ricordo m|minne n|Erinnerung f, Andenken n
mente f|esprit m|mind|sinn n|mente f|sinne n|Geist m, Verstand m
espíritu m|esprit m|spirit|ånd m|spirito m|ande c, anda c|Geist m
alma f|âme f|soul|sjel m|anima f|själ c|Seele f
inteligencia f|intelligence f|intelligence|intelligens m|intelligenza f|intelligens c|Intelligenz f
imaginación f|imagination f|imagination|fantasi m|immaginazione f, fantasia f|fantasi c|Fantasie f
atención f|attention f|attention|oppmerksomhet f|attenzione f|uppmärksamhet c|Aufmerksamkeit f
interés m|intérêt m|interest|interesse m|interesse m|intresse n|Interesse n
esfuerzo m|effort m|effort|innsats m, anstrengelse m|sforzo m|ansträngning c, insats c|Anstrengung f, Mühe f
éxito m|succès m, réussite f|success|suksess m|successo m|framgång c, succé c|Erfolg m
fracaso m|échec m|failure|fiasko m|fallimento m, insuccesso m|misslyckande n|Misserfolg m
decisión f|décision f|decision|beslutning m|decisione f|beslut n|Entscheidung f, Beschluss m
elección f|choix m|choice|valg n|scelta f|val n|Wahl f, Auswahl f
elecciones f|élections f|election|valg n|elezioni f, elezione f|val n|Wahl f
opción f|option f|option|alternativ n|opzione f|alternativ n|Option f
posibilidad f|possibilité f|possibility|mulighet m|possibilità f|möjlighet c|Möglichkeit f
oportunidad f|occasion f, opportunité f|opportunity, chance|sjanse m, mulighet m|opportunità f, occasione f|chans c, möjlighet c|Gelegenheit f, Chance f
ocasión f|occasion f|occasion|anledning f|occasione f|tillfälle n|Anlass m, Gelegenheit f
suerte f|chance f|luck|flaks m|fortuna f|tur c|Glück n
riesgo m|risque m|risk|risiko m|rischio m|risk c|Risiko n
peligro m|danger m|danger|fare m|pericolo m|fara c|Gefahr f
seguridad f|sécurité f|safety, security|sikkerhet f|sicurezza f|säkerhet c|Sicherheit f
ayuda f|aide f|help|hjelp f|aiuto m|hjälp c|Hilfe f
apoyo m|soutien m|support|støtte f|sostegno m, appoggio m|stöd n|Unterstützung f
consejo m|conseil m|advice|råd n|consiglio m|råd n|Rat m, Ratschlag m
regla f|règle f|rule|regel m|regola f|regel c|Regel f
regla f|règle f|ruler|linjal m|righello m|linjal c|Lineal n
norma f|norme f|norm, rule|norm m, regel m|norma f|norm c, regel c|Norm f, Regel f
orden m|ordre m|order|orden m, rekkefølge f|ordine m|ordning c|Ordnung f, Reihenfolge f
orden f|ordre m|order|ordre m|ordine m|order c|Befehl m, Auftrag m
control m|contrôle m|control|kontroll m|controllo m|kontroll c|Kontrolle f
poder m|pouvoir m|power|makt f|potere m|makt c|Macht f
fuerza f|force f|strength, force|styrke m, kraft f|forza f|styrka c, kraft c|Kraft f, Stärke f
debilidad f|faiblesse f|weakness|svakhet f|debolezza f|svaghet c|Schwäche f
energía f|énergie f|energy|energi m|energia f|energi c|Energie f
amor m|amour m|love|kjærlighet m|amore m|kärlek c|Liebe f
odio m|haine f|hatred|hat n|odio m|hat n|Hass m
alegría f|joie f|joy|glede m|gioia f, allegria f|glädje c|Freude f
felicidad f|bonheur m|happiness|lykke f|felicità f|lycka c|Glück n
tristeza f|tristesse f|sadness|tristhet f|tristezza f|sorgsenhet c|Traurigkeit f
miedo m|peur f|fear|frykt m|paura f|rädsla c|Angst f, Furcht f
ira f, enfado m|colère f|anger|sinne n|rabbia f, ira f|ilska c, vrede c|Wut f, Ärger m, Zorn m
sorpresa f|surprise f|surprise|overraskelse f|sorpresa f|överraskning c|Überraschung f
vergüenza f|honte f|shame|skam f|vergogna f|skam c|Scham f
orgullo m|fierté f, orgueil m|pride|stolthet f|orgoglio m|stolthet c|Stolz m
celos m|jalousie f|jealousy|sjalusi m|gelosia f|svartsjuka c|Eifersucht f
esperanza f|espoir m, espérance f|hope|håp n|speranza f|hopp n|Hoffnung f
sentimiento m|sentiment m|feeling|følelse m|sentimento m|känsla c|Gefühl n
emoción f|émotion f|emotion|følelse m|emozione f|känsla c|Emotion f, Gefühl n
deseo m|désir m, souhait m|wish, desire|ønske n|desiderio m|önskan c|Wunsch m
placer m|plaisir m|pleasure|nytelse m, fornøyelse m|piacere m|nöje n|Vergnügen n
aburrimiento m|ennui m|boredom|kjedsomhet f|noia f|leda c, tristess c|Langeweile f
preocupación f|inquiétude f, souci m|worry|bekymring f|preoccupazione f|oro c, bekymmer n|Sorge f
paciencia f|patience f|patience|tålmodighet n|pazienza f|tålamod n|Geduld f
confianza f|confiance f|trust, confidence|tillit m|fiducia f|förtroende n, tillit c|Vertrauen n
respeto m|respect m|respect|respekt m|rispetto m|respekt c|Respekt m
valor m|valeur f|value|verdi m|valore m|värde n|Wert m
valor m, coraje m|courage m|courage|mot n|coraggio m|mod n|Mut m
carácter m|caractère m|character|karakter m, lynne n|carattere m|karaktär c|Charakter m
personaje m|personnage m|character|figur m|personaggio m|figur c, karaktär c|Figur f
comportamiento m|comportement m|behaviour|oppførsel m|comportamento m|beteende n|Verhalten n, Benehmen n
costumbre f|habitude f, coutume f|habit, custom|vane m, skikk m|abitudine f, usanza f|vana c, sed c|Gewohnheit f, Brauch m
hábito m|habitude f|habit|vane m|abitudine f|vana c|Gewohnheit f
risa f|rire m|laugh|latter m|risata f|skratt n|Lachen n
sonrisa f|sourire m|smile|smil n|sorriso m|leende n|Lächeln n
beso m|baiser m, bisou m|kiss|kyss n|bacio m|kyss c, puss c|Kuss m
abrazo m|étreinte f|hug|klem m|abbraccio m|kram c|Umarmung f
regalo m|cadeau m|gift, present|gave m|regalo m|present c, gåva c|Geschenk n
sorteo m|tirage au sort m|draw|trekning f|sorteggio m|dragning c|Auslosung f, Ziehung f
broma f, chiste m|blague f, plaisanterie f|joke|vits m, spøk m|scherzo m, barzelletta f|skämt n, vits c|Witz m, Scherz m
ruido m|bruit m|noise|støy m, lyd m|rumore m|buller n, ljud n|Lärm m, Geräusch n
sonido m|son m|sound|lyd m|suono m|ljud n|Klang m, Ton m
silencio m|silence m|silence|stillhet f|silenzio m|tystnad c|Stille f, Schweigen n
luz f|lumière f|light|lys n|luce f|ljus n|Licht n
sombra f|ombre f|shadow, shade|skygge m|ombra f|skugga c|Schatten m
oscuridad f|obscurité f|darkness|mørke n|buio m, oscurità f|mörker n|Dunkelheit f
color m|couleur f|colour|farge m|colore m|färg c|Farbe f
forma f|forme f|shape, form|form f|forma f|form c|Form f
manera f, modo m, forma f|manière f, façon f|way|måte m|modo m, maniera f|sätt n|Weise f, Art f
tipo m|type m|type, kind|type m, slag n|tipo m, genere m|typ c, slag n|Typ m, Art f
especie f|espèce f|species|art m|specie f|art c|Art f
grupo m|groupe m|group|gruppe m|gruppo m|grupp c|Gruppe f
equipo m|équipe f|team|lag n|squadra f|lag n|Mannschaft f, Team n
equipo m|équipement m|equipment|utstyr n|attrezzatura f|utrustning c|Ausrüstung f
miembro m|membre m|member|medlem n|membro m|medlem c|Mitglied n
parte f|partie f, part f|part|del m|parte f|del c|Teil m
pedazo m, trozo m|morceau m|piece|stykke n, bit m|pezzo m|bit c, stycke n|Stück n
mitad f|moitié f|half|halvdel m|metà f|hälft c, halva c|Hälfte f
cuarto m|quart m|quarter|kvart m|quarto m|kvart c|Viertel n
número m|nombre m|number|tall n|numero m|tal n, siffra c|Zahl f
número m|numéro m|number|nummer n|numero m|nummer n|Nummer f
cantidad f|quantité f|amount, quantity|mengde m|quantità f|mängd c|Menge f
lista f|liste f|list|liste f|lista f, elenco m|lista c|Liste f
fila f|rangée f|row|rad m|fila f|rad c|Reihe f
cola f, fila f|queue f|queue, line|kø m|coda f, fila f|kö c|Schlange f
cola f|queue f|tail|hale m|coda f|svans c|Schwanz m
línea f|ligne f|line|linje m|linea f, riga f|linje c|Linie f
punto m|point m|point|punkt n|punto m|punkt c|Punkt m
punto m|point m|full stop, period|punktum n|punto m|punkt c|Punkt m
círculo m|cercle m|circle|sirkel m|cerchio m, circolo m|cirkel c|Kreis m
cuadrado m|carré m|square|kvadrat n|quadrato m|kvadrat c|Quadrat n
lado m|côté m|side|side f|lato m|sida c|Seite f
borde m|bord m|edge|kant m|bordo m, orlo m|kant c|Rand m, Kante f
centro m|centre m|centre|sentrum n|centro m|centrum n|Zentrum n
medio m|milieu m|middle|midte m|mezzo m|mitt c|Mitte f
medio m|moyen m|means|middel n|mezzo m|medel n|Mittel n
esquina f|coin m|corner|hjørne n|angolo m|hörn n|Ecke f
rincón m|coin m|corner|krok m|angolo m|hörn n, vrå c|Ecke f
fondo m|fond m|bottom, background|bunn m, bakgrunn m|fondo m, sfondo m|botten c, bakgrund c|Grund m, Hintergrund m
interior m|intérieur m|inside|innside f|interno m|insida c|Innenseite f
exterior m|extérieur m|outside|utside f|esterno m|utsida c|Außenseite f
altura f|hauteur f|height|høyde m|altezza f|höjd c|Höhe f
longitud f|longueur f|length|lengde m|lunghezza f|längd c|Länge f
anchura f|largeur f|width|bredde f|larghezza f|bredd c|Breite f
profundidad f|profondeur f|depth|dybde m|profondità f|djup n|Tiefe f
peso m|poids m|weight|vekt m|peso m|vikt c|Gewicht n
distancia f|distance f|distance|avstand m|distanza f|avstånd n|Entfernung f, Abstand m
velocidad f|vitesse f|speed|fart m|velocità f|fart c, hastighet c|Geschwindigkeit f
kilómetro m|kilomètre m|kilometre|kilometer m|chilometro m|kilometer c|Kilometer m
metro m|mètre m|metre|meter m|metro m|meter c|Meter m
metro m|métro m|underground, subway|T-bane m|metropolitana f, metro f|tunnelbana c|U-Bahn f
kilo m|kilo m|kilo|kilo n|chilo m|kilo n|Kilo n
litro m|litre m|litre|liter m|litro m|liter c|Liter m
grado m|degré m|degree|grad m|grado m|grad c|Grad m
nivel m|niveau m|level|nivå n|livello m|nivå c|Niveau n, Ebene f
cosa f|chose f|thing|ting m|cosa f|sak c|Ding n, Sache f
objeto m|objet m|object|gjenstand m|oggetto m|föremål n|Gegenstand m, Objekt n
caja f|boîte f|box|boks m, eske f|scatola f|låda c, ask c|Kiste f, Schachtel f
caja f|caisse f|cash desk, checkout|kasse f|cassa f|kassa c|Kasse f
paquete m|paquet m, colis m|package, parcel|pakke f|pacco m|paket n|Paket n
lata f|boîte f, canette f|can, tin|boks m|lattina f, barattolo m|burk c|Dose f
juguete m|jouet m|toy|leketøy n|giocattolo m|leksak c|Spielzeug n
muñeca f|poupée f|doll|dukke f|bambola f|docka c|Puppe f
muñeca f|poignet m|wrist|håndledd n|polso m|handled c|Handgelenk n
pelota f, balón m|ballon m, balle f|ball|ball m|palla f, pallone m|boll c|Ball m
bala f|balle f|bullet|kule f|proiettile m|kula c|Kugel f
juego m|jeu m|game|spill n, lek m|gioco m|spel n, lek c|Spiel n
partido m|match m|match, game|kamp m|partita f|match c|Spiel n
partido m|parti m|party|parti n|partito m|parti n|Partei f
jugador x|joueur x|player|spiller m|giocatore x|spelare c|Spieler x
entrenador x|entraîneur m|coach|trener m|allenatore x|tränare c|Trainer x
deporte m|sport m|sport|idrett m, sport m|sport m|idrott c, sport c|Sport m
fútbol m|football m|football, soccer|fotball m|calcio m|fotboll c|Fußball m
baloncesto m|basket m|basketball|basketball m|pallacanestro f, basket m|basket c|Basketball m
tenis m|tennis m|tennis|tennis m|tennis m|tennis c|Tennis n
natación f|natation f|swimming|svømming f|nuoto m|simning c|Schwimmen n
esquí m|ski m|skiing, ski|ski f|sci m|skidåkning c, skida c|Skifahren n, Ski m
piscina f|piscine f|swimming pool|svømmebasseng n|piscina f|simbassäng c, pool c|Schwimmbad n
gimnasio m|salle de sport f, gymnase m|gym|treningssenter n|palestra f|gym n|Fitnessstudio n
estadio m|stade m|stadium|stadion n|stadio m|stadion n|Stadion n
campeón x|champion x|champion|mester m|campione x|mästare c|Meister x
ganador x|gagnant x|winner|vinner m|vincitore x|vinnare c|Gewinner x, Sieger x
victoria f|victoire f|victory|seier m|vittoria f|seger c|Sieg m
derrota f|défaite f|defeat|nederlag n|sconfitta f|nederlag n, förlust c|Niederlage f
gol m|but m|goal|mål n|gol m|mål n|Tor n
objetivo m, meta f|objectif m, but m|goal, aim|mål n|obiettivo m, meta f, scopo m|mål n|Ziel n
premio m|prix m|prize|pris m, premie m|premio m|pris n|Preis m
música f|musique f|music|musikk m|musica f|musik c|Musik f
canción f|chanson f|song|sang m|canzone f|sång c, låt c|Lied n
canto m|chant m|singing|sang m|canto m|sång c|Gesang m
baile m, danza f|danse f|dance|dans m|ballo m, danza f|dans c|Tanz m
guitarra f|guitare f|guitar|gitar m|chitarra f|gitarr c|Gitarre f
piano m|piano m|piano|piano n|pianoforte m|piano n|Klavier n
instrumento m|instrument m|instrument|instrument n|strumento m|instrument n|Instrument n
concierto m|concert m|concert|konsert m|concerto m|konsert c|Konzert n
cine m|cinéma m|cinema|kino m|cinema m|bio c|Kino n
película f|film m|film, movie|film m|film m|film c|Film m
teatro m|théâtre m|theatre|teater n|teatro m|teater c|Theater n
obra f|œuvre f|work|verk n|opera f|verk n|Werk n
obra f|pièce de théâtre f|play|skuespill n|opera teatrale f|pjäs c|Theaterstück n
obras f|travaux m|roadworks, building works|byggearbeid n|lavori m|byggarbete n|Bauarbeiten p
escena f|scène f|scene|scene m|scena f|scen c|Szene f
escenario m|scène f|stage|scene m|palcoscenico m, palco m|scen c|Bühne f
espectáculo m|spectacle m|show|forestilling f|spettacolo m|föreställning c|Vorstellung f, Show f
público m|public m|audience|publikum n|pubblico m|publik c|Publikum n
arte m|art m|art|kunst m|arte f|konst c|Kunst f
cuadro m, pintura f|tableau m, peinture f|painting|maleri n|quadro m, dipinto m|målning c, tavla c|Gemälde n, Bild n
pintura f|peinture f|paint|maling m|vernice f, pittura f|färg c|Farbe f
dibujo m|dessin m|drawing|tegning m|disegno m|teckning c|Zeichnung f
imagen f|image f|image, picture|bilde n|immagine f|bild c|Bild n
foto f, fotografía f|photo f, photographie f|photo, photograph|foto n, bilde n|foto f, fotografia f|foto n, bild c|Foto n
cámara f|appareil photo m|camera|kamera n|macchina fotografica f, fotocamera f|kamera c|Kamera f
museo m|musée m|museum|museum n|museo m|museum n|Museum n
exposición f|exposition f|exhibition|utstilling f|mostra f, esposizione f|utställning c|Ausstellung f
novela f|roman m|novel|roman m|romanzo m|roman c|Roman m
poema m|poème m|poem|dikt n|poesia f|dikt c|Gedicht n
poeta b|poète m|poet|poet m|poeta m|poet c, diktare c|Dichter x
biblioteca f|bibliothèque f|library|bibliotek n|biblioteca f|bibliotek n|Bibliothek f
cultura f|culture f|culture|kultur m|cultura f|kultur c|Kultur f
tradición f|tradition f|tradition|tradisjon m|tradizione f|tradition c|Tradition f
estilo m|style m|style|stil m|stile m|stil c|Stil m
belleza f|beauté f|beauty|skjønnhet f|bellezza f|skönhet c|Schönheit f
periódico m, diario m|journal m|newspaper|avis f|giornale m, quotidiano m|tidning c|Zeitung f
diario m|journal m|diary|dagbok f|diario m|dagbok c|Tagebuch n
revista f|revue f, magazine m|magazine|blad n, tidsskrift n|rivista f|tidskrift c, tidning c|Zeitschrift f
noticia f|nouvelle f|piece of news|nyhet m|notizia f|nyhet c|Nachricht f
noticias f|actualités f, nouvelles f|news|nyheter|notizie f, notiziario m|nyheter p|Nachrichten p
artículo m|article m|article|artikkel m|articolo m|artikel c|Artikel m
título m|titre m|title|tittel m|titolo m|titel c|Titel m
título m|diplôme m|degree, diploma|vitnemål n|titolo m, diploma m|examensbevis n, diplom n|Abschluss m, Diplom n
televisión f|télévision f|television|fjernsyn n|televisione f|tv c|Fernsehen n
radio f|radio f|radio|radio m|radio f|radio c|Radio n
programa m|programme m|programme|program n|programma m|program n|Programm n, Sendung f
anuncio m|annonce f, publicité f|advertisement, ad|annonse m, reklame m|pubblicità f, annuncio m|annons c, reklam c|Anzeige f, Werbung f
anuncio m|annonce f|announcement|kunngjøring f|annuncio m|tillkännagivande n|Ankündigung f
publicidad f|publicité f|advertising|reklame m|pubblicità f|reklam c|Werbung f
ordenador m, computadora f|ordinateur m|computer|datamaskin m|computer m|dator c|Computer m, Rechner m
pantalla f|écran m|screen|skjerm m|schermo m|skärm c|Bildschirm m
teclado m|clavier m|keyboard|tastatur n|tastiera f|tangentbord n|Tastatur f
ratón m|souris f|mouse|mus f|topo m, mouse m|mus c|Maus f
teléfono m|téléphone m|telephone, phone|telefon m|telefono m|telefon c|Telefon n
móvil m|portable m|mobile phone, cell phone|mobiltelefon m|cellulare m, telefonino m|mobiltelefon c, mobil c|Handy n
llamada f|appel m|call|samtale m, oppringning f|chiamata f, telefonata f|samtal n|Anruf m
mensaje m|message m|message|melding f|messaggio m|meddelande n|Nachricht f
correo m|courrier m|mail, post|post m|posta f|post c|Post f
correo electrónico m|courriel m, e-mail m|email|e-post m|mail f, email f|mejl n, e-post c|E-Mail f
internet m|internet m|internet|internett n|internet m|internet n|Internet n
red f|réseau m|network|nettverk n|rete f|nätverk n|Netzwerk n
red f|filet m|net|nett n|rete f|nät n|Netz n
sitio web m|site web m|website|nettsted n|sito web m, sito m|webbplats c, hemsida c|Website f
enlace m|lien m|link|lenke f|link m, collegamento m|länk c|Link m
contraseña f|mot de passe m|password|passord n|password f|lösenord n|Passwort n
usuario x|utilisateur x|user|bruker m|utente b|användare c|Benutzer x, Nutzer x
archivo m|fichier m|file|fil f|file m|fil c|Datei f
datos m|données f|data|data m|dati m|data c, uppgifter p|Daten p
información f|information f|information|informasjon m|informazione f|information c|Information f
tecnología f|technologie f|technology|teknologi m|tecnologia f|teknik c, teknologi c|Technologie f, Technik f
aplicación f|application f|application, app|app m|applicazione f, app f|app c|App f
batería f|batterie f|battery|batteri n|batteria f|batteri n|Batterie f
electricidad f|électricité f|electricity|elektrisitet m|elettricità f|elektricitet c, el c|Strom m, Elektrizität f
corriente f|courant m|current|strøm m|corrente f|ström c|Strom m, Strömung f
enchufe m|prise f|socket, plug|stikkontakt m|presa f, spina f|uttag n, kontakt c|Steckdose f, Stecker m
sello m|timbre m|stamp|frimerke n|francobollo m|frimärke n|Briefmarke f
sobre m|enveloppe f|envelope|konvolutt m|busta f|kuvert n|Briefumschlag m
dirección f|adresse f|address|adresse f|indirizzo m|adress c|Adresse f
dirección f|direction f|direction|retning m|direzione f|riktning c|Richtung f
ciudad f|ville f|city, town|by m|città f|stad c|Stadt f
pueblo m|village m|village|landsby m|paese m, villaggio m|by c|Dorf n
pueblo m|peuple m|people|folk n|popolo m|folk n|Volk n
capital f|capitale f|capital|hovedstad m|capitale f|huvudstad c|Hauptstadt f
barrio m|quartier m|neighbourhood, district|bydel m, nabolag n|quartiere m|stadsdel c, kvarter n|Viertel n, Stadtteil m
calle f|rue f|street|gate f|strada f, via f|gata c|Straße f
avenida f|avenue f|avenue|aveny m|viale m|aveny c|Allee f
plaza f|place f|square|torg n|piazza f|torg n|Platz m
lugar m, sitio m|lieu m, endroit m|place|sted n|luogo m, posto m|plats c, ställe n|Ort m, Platz m
asiento m|siège m, place f|seat|sete n, plass m|posto m, sedile m|sittplats c, säte n|Sitz m, Sitzplatz m
espacio m|espace m|space|plass m, rom n|spazio m|utrymme n, plats c|Platz m, Raum m
puente m|pont m|bridge|bro f|ponte m|bro c|Brücke f
torre f|tour f|tower|tårn n|torre f|torn n|Turm m
castillo m|château m|castle|slott n|castello m|slott n, borg c|Schloss n, Burg f
palacio m|palais m|palace|palass n|palazzo m|palats n|Palast m
iglesia f|église f|church|kirke f|chiesa f|kyrka c|Kirche f
ayuntamiento m|mairie f|town hall|rådhus n|municipio m|stadshus n, rådhus n|Rathaus n
comisaría f|commissariat m|police station|politistasjon m|commissariato m, questura f|polisstation c|Polizeiwache f
estación f|gare f, station f|station|stasjon m|stazione f|station c|Bahnhof m, Station f
parada f|arrêt m|stop|holdeplass m|fermata f|hållplats c|Haltestelle f
aeropuerto m|aéroport m|airport|flyplass m|aeroporto m|flygplats c|Flughafen m
puerto m|port m|port, harbour|havn f|porto m|hamn c|Hafen m
hotel m|hôtel m|hotel|hotell n|albergo m, hotel m|hotell n|Hotel n
parque m|parc m|park|park m|parco m|park c|Park m
semáforo m|feu m|traffic light|trafikklys n|semaforo m|trafikljus n|Ampel f
acera f|trottoir m|pavement, sidewalk|fortau n|marciapiede m|trottoar c|Gehweg m, Bürgersteig m
camino m|chemin m|path, way|vei m, sti m|strada f, sentiero m, cammino m|väg c, stig c|Weg m
carretera f|route f|road|vei m|strada f|väg c|Straße f
autopista f|autoroute f|motorway, highway|motorvei m|autostrada f|motorväg c|Autobahn f
cruce m|carrefour m|crossroads|veikryss n|incrocio m|korsning c|Kreuzung f
tráfico m|circulation f|traffic|trafikk m|traffico m|trafik c|Verkehr m
atasco m|embouteillage m|traffic jam|trafikkork m|ingorgo m|trafikstockning c, bilkö c|Stau m
coche m, carro m|voiture f|car|bil m|macchina f, auto f, automobile f|bil c|Auto n, Wagen m
autobús m|bus m, autobus m|bus|buss m|autobus m, pullman m|buss c|Bus m
tren m|train m|train|tog n|treno m|tåg n|Zug m
tranvía m|tramway m|tram|trikk m|tram m|spårvagn c|Straßenbahn f
avión m|avion m|plane|fly n|aereo m|flygplan n|Flugzeug n
barco m|bateau m|boat, ship|båt m, skip n|barca f, nave f|båt c, fartyg n|Schiff n, Boot n
bicicleta f|vélo m, bicyclette f|bicycle, bike|sykkel m|bicicletta f, bici f|cykel c|Fahrrad n, Rad n
moto f|moto f|motorbike|motorsykkel m|moto f, motocicletta f|motorcykel c|Motorrad n
camión m|camion m|lorry, truck|lastebil m|camion m|lastbil c|Lastwagen m
taxi m|taxi m|taxi|drosje f|taxi m|taxi c|Taxi n
rueda f|roue f|wheel|hjul n|ruota f|hjul n|Rad n
motor m|moteur m|engine, motor|motor m|motore m|motor c|Motor m
gasolina f|essence f|petrol, gas|bensin m|benzina f|bensin c|Benzin n
petróleo m|pétrole m|oil|olje m|petrolio m|olja c|Erdöl n
vuelo m|vol m|flight|flytur m|volo m|flyg n, flygning c|Flug m
robo m|vol m|theft, robbery|tyveri n, ran n|furto m, rapina f|stöld c, rån n|Diebstahl m, Raub m
viaje m|voyage m|journey, trip|reise f|viaggio m|resa c|Reise f
viajero x|voyageur x|traveller|reisende m|viaggiatore x|resenär c|Reisende b
pasajero x|passager x|passenger|passasjer m|passeggero x|passagerare c|Passagier x, Fahrgast m
turista b|touriste b|tourist|turist m|turista b|turist c|Tourist x
turismo m|tourisme m|tourism|turisme m|turismo m|turism c|Tourismus m
pasaporte m|passeport m|passport|pass n|passaporto m|pass n|Pass m, Reisepass m
mapa m|carte f|map|kart n|mappa f, carta f, cartina f|karta c|Karte f, Landkarte f
llegada f|arrivée f|arrival|ankomst m|arrivo m|ankomst c|Ankunft f
retraso m|retard m|delay|forsinkelse m|ritardo m|försening c|Verspätung f
vuelta f|retour m|return|retur m|ritorno m|återkomst c, retur c|Rückkehr f
vuelta f|tour m|turn, lap|runde m|giro m|varv n|Runde f
paseo m|promenade f|walk|spasertur m|passeggiata f|promenad c|Spaziergang m
paso m|pas m|step|skritt n|passo m|steg n|Schritt m
visita f|visite f|visit|besøk n|visita f|besök n|Besuch m
país m|pays m|country|land n|paese m|land n|Land n
mundo m|monde m|world|verden f|mondo m|värld c|Welt f
tierra f|terre f|earth, land|jord f|terra f|jord c|Erde f, Land n
continente m|continent m|continent|kontinent n|continente m|kontinent c|Kontinent m
Europa f|Europe f|Europe|Europa|Europa f|Europa|Europa n
España f|Espagne f|Spain|Spania|Spagna f|Spanien|Spanien n
Francia f|France f|France|Frankrike|Francia f|Frankrike|Frankreich n
Inglaterra f|Angleterre f|England|England|Inghilterra f|England|England n
Alemania f|Allemagne f|Germany|Tyskland|Germania f|Tyskland|Deutschland n
Italia f|Italie f|Italy|Italia|Italia f|Italien|Italien n
Noruega f|Norvège f|Norway|Norge|Norvegia f|Norge|Norwegen n
Estados Unidos m|États-Unis m|United States|USA|Stati Uniti m|USA|USA p
región f|région f|region|region m|regione f|region c|Region f
frontera f|frontière f|border|grense m|confine m, frontiera f|gräns c|Grenze f
límite m|limite f|limit|grense m|limite m|gräns c|Grenze f
norte m|nord m|north|nord|nord m|norr c|Norden m
sur m|sud m|south|sør|sud m|söder c|Süden m
este m|est m|east|øst|est m|öster c|Osten m
oeste m|ouest m|west|vest|ovest m|väster c|Westen m
derecha f|droite f|right|høyre|destra f|höger|Rechte f
izquierda f|gauche f|left|venstre|sinistra f|vänster|Linke f
extranjero x|étranger x|foreigner|utlending m|straniero x|utlänning c|Ausländer x
extranjero m|étranger m|abroad|utlandet n|estero m|utland n|Ausland n
desconocido x|inconnu x|stranger|fremmed m|sconosciuto x, estraneo x|främling c|Fremde b
ciudadano x|citoyen x|citizen|borger m|cittadino x|medborgare c|Bürger x
refugiado x|réfugié x|refugee|flyktning m|rifugiato x, profugo x|flykting c|Flüchtling m
inmigrante b|immigré x|immigrant|innvandrer m|immigrato x|invandrare c|Einwanderer m
población f|population f|population|befolkning f|popolazione f|befolkning c|Bevölkerung f
gobierno m|gouvernement m|government|regjering f|governo m|regering c|Regierung f
estado m|État m|state|stat m|stato m|stat c|Staat m
estado m|état m|state, condition|tilstand m|stato m, condizione f|tillstånd n, skick n|Zustand m
presidente x|président x|president|president m|presidente b|president c|Präsident x
ministro x|ministre b|minister|minister m, statsråd m|ministro x|minister c|Minister x
alcalde m|maire b|mayor|borgermester m|sindaco x|borgmästare c|Bürgermeister x
rey m|roi m|king|konge m|re m|kung c|König m
reina f|reine f|queen|dronning f|regina f|drottning c|Königin f
príncipe m|prince m|prince|prins m|principe m|prins c|Prinz m
princesa f|princesse f|princess|prinsesse f|principessa f|prinsessa c|Prinzessin f
política f|politique f|politics, policy|politikk m|politica f|politik c|Politik f
político x|homme politique m|politician|politiker m|politico x|politiker c|Politiker x
democracia f|démocratie f|democracy|demokrati n|democrazia f|demokrati c|Demokratie f
libertad f|liberté f|freedom|frihet f|libertà f|frihet c|Freiheit f
igualdad f|égalité f|equality|likhet f, likestilling f|uguaglianza f, parità f|jämlikhet c, jämställdhet c|Gleichheit f, Gleichberechtigung f
justicia f|justice f|justice|rettferdighet f|giustizia f|rättvisa c|Gerechtigkeit f, Justiz f
derecho m|droit m|right|rett m, rettighet m|diritto m|rättighet c, rätt c|Recht n
derecho m|droit m|law|jus m|diritto m|juridik c|Jura p
ley f|loi f|law|lov m|legge f|lag c|Gesetz n
deber m|devoir m|duty|plikt f|dovere m|plikt c|Pflicht f
responsabilidad f|responsabilité f|responsibility|ansvar n|responsabilità f|ansvar n|Verantwortung f
juez b|juge b|judge|dommer m|giudice b|domare c|Richter x
juicio m|procès m|trial|rettssak m|processo m|rättegång c|Prozess m
juicio m|jugement m|judgement|dømmekraft f|giudizio m|omdöme n|Urteil n
tribunal m|tribunal m|court|domstol m|tribunale m|domstol c|Gericht n
testigo b|témoin m|witness|vitne n|testimone b|vittne n|Zeuge x
crimen m, delito m|crime m, délit m|crime|forbrytelse m|crimine m, reato m, delitto m|brott n|Verbrechen n, Straftat f
delincuente b, criminal b|criminel x|criminal|forbryter m|criminale b, delinquente b|brottsling c|Verbrecher x, Täter x
ladrón x|voleur x|thief|tyv m|ladro x|tjuv c|Dieb x
asesinato m|meurtre m, assassinat m|murder|mord n|omicidio m, assassinio m|mord n|Mord m
asesino x|assassin m, meurtrier x|murderer|morder m|assassino x|mördare c|Mörder x
prisión f, cárcel f|prison f|prison, jail|fengsel n|prigione f, carcere m|fängelse n|Gefängnis n
preso x|prisonnier x|prisoner|fange m|prigioniero x, detenuto x|fånge c|Gefangene b, Häftling m
víctima f|victime f|victim|offer n|vittima f|offer n|Opfer n
violencia f|violence f|violence|vold m|violenza f|våld n|Gewalt f
arma f|arme f|weapon|våpen n|arma f|vapen n|Waffe f
pistola f|pistolet m|gun|pistol m|pistola f|pistol c|Pistole f
bomba f|bombe f|bomb|bombe f|bomba f|bomb c|Bombe f
bomba f|pompe f|pump|pumpe f|pompa f|pump c|Pumpe f
guerra f|guerre f|war|krig m|guerra f|krig n|Krieg m
paz f|paix f|peace|fred m|pace f|fred c|Frieden m
ejército m|armée f|army|hær m|esercito m|armé c|Armee f, Heer n
batalla f|bataille f|battle|slag n|battaglia f|slag n|Schlacht f
lucha f|lutte f|fight, struggle|kamp m|lotta f|kamp c|Kampf m
ataque m|attaque f|attack|angrep n|attacco m|attack c, angrepp n|Angriff m
defensa f|défense f|defence|forsvar n|difesa f|försvar n|Verteidigung f
acuerdo m|accord m|agreement|avtale m, enighet f|accordo m|avtal n, överenskommelse c|Abkommen n, Vereinbarung f
contrato m|contrat m|contract|kontrakt m|contratto m|kontrakt n|Vertrag m
desacuerdo m|désaccord m|disagreement|uenighet f|disaccordo m|oenighet c|Uneinigkeit f
conflicto m|conflit m|conflict|konflikt m|conflitto m|konflikt c|Konflikt m
discusión f|discussion f, dispute f|discussion, argument|diskusjon m, krangel m|discussione f, litigio m|diskussion c, gräl n|Diskussion f, Streit m
conversación f|conversation f|conversation|samtale m|conversazione f|samtal n, konversation c|Gespräch n
discurso m|discours m|speech|tale m|discorso m|tal n|Rede f
religión f|religion f|religion|religion m|religione f|religion c|Religion f
dios m|dieu m|god|gud m|dio m|gud c|Gott m
fe f|foi f|faith|tro f|fede f|tro c|Glaube m
sacerdote m, cura m|prêtre m|priest|prest m|sacerdote m, prete m|präst c|Priester m, Pfarrer x
cura f|guérison f, remède m|cure|kur m|cura f|kur c|Kur f
ángel m|ange m|angel|engel m|angelo m|ängel c|Engel m
diablo m|diable m|devil|djevel m|diavolo m|djävul c|Teufel m
cielo m|ciel m|sky|himmel m|cielo m|himmel c|Himmel m
cielo m|paradis m|heaven|himmel m|cielo m, paradiso m|himmel c|Himmel m
infierno m|enfer m|hell|helvete n|inferno m|helvete n|Hölle f
naturaleza f|nature f|nature|natur m|natura f|natur c|Natur f
medio ambiente m|environnement m|environment|miljø n|ambiente m|miljö c|Umwelt f
sol m|soleil m|sun|sol f|sole m|sol c|Sonne f
luna f|lune f|moon|måne m|luna f|måne c|Mond m
estrella f|étoile f|star|stjerne f|stella f|stjärna c|Stern m
planeta m|planète f|planet|planet m|pianeta m|planet c|Planet m
nube f|nuage m|cloud|sky f|nuvola f|moln n|Wolke f
lluvia f|pluie f|rain|regn n|pioggia f|regn n|Regen m
nieve f|neige f|snow|snø m|neve f|snö c|Schnee m
viento m|vent m|wind|vind m|vento m|vind c|Wind m
tormenta f|orage m, tempête f|storm|storm m, uvær n|tempesta f, temporale m|storm c, oväder n|Sturm m, Gewitter n
niebla f|brouillard m|fog|tåke f|nebbia f|dimma c|Nebel m
rayo m|éclair m|lightning|lyn n|fulmine m|blixt c|Blitz m
trueno m|tonnerre m|thunder|torden m|tuono m|åska c|Donner m
clima m|climat m|climate|klima n|clima m|klimat n|Klima n
temperatura f|température f|temperature|temperatur m|temperatura f|temperatur c|Temperatur f
calor m|chaleur f|heat|varme m|caldo m, calore m|värme c, hetta c|Hitze f, Wärme f
frío m|froid m|cold|kulde f|freddo m|kyla c, köld c|Kälte f
aire m|air m|air|luft f|aria f|luft c|Luft f
fuego m|feu m|fire|ild m|fuoco m|eld c|Feuer n
incendio m|incendie m|fire|brann m|incendio m|brand c|Brand m
humo m|fumée f|smoke|røyk m|fumo m|rök c|Rauch m
ceniza f|cendre f|ash|aske f|cenere f|aska c|Asche f
terremoto m|tremblement de terre m|earthquake|jordskjelv n|terremoto m|jordbävning c|Erdbeben n
inundación f|inondation f|flood|flom m|alluvione f, inondazione f|översvämning c|Überschwemmung f, Hochwasser n
sequía f|sécheresse f|drought|tørke m|siccità f|torka c|Dürre f
contaminación f|pollution f|pollution|forurensning f|inquinamento m|förorening c|Verschmutzung f
mar m|mer f|sea|hav n, sjø m|mare m|hav n, sjö c|Meer n, See f
océano m|océan m|ocean|hav n|oceano m|ocean c|Ozean m
ola f|vague f|wave|bølge m|onda f|våg c|Welle f
playa f|plage f|beach|strand f|spiaggia f|strand c|Strand m
costa f|côte f|coast|kyst m|costa f|kust c|Küste f
isla f|île f|island|øy f|isola f|ö c|Insel f
río m|rivière f, fleuve m|river|elv f|fiume m|flod c, älv c|Fluss m
lago m|lac m|lake|innsjø m|lago m|sjö c|See m
montaña f|montagne f|mountain|fjell n|montagna f, monte m|berg n, fjäll n|Berg m, Gebirge n
colina f|colline f|hill|ås m, bakke m|collina f|kulle c, backe c|Hügel m
valle m|vallée f|valley|dal m|valle f|dal c|Tal n
cueva f|grotte f|cave|hule f|grotta f, caverna f|grotta c|Höhle f
desierto m|désert m|desert|ørken m|deserto m|öken c|Wüste f
bosque m|forêt f, bois m|forest, wood|skog m|bosco m, foresta f|skog c|Wald m
selva f|jungle f|jungle|jungel m|giungla f|djungel c|Dschungel m
campo m|champ m|field|åker m, felt n|campo m|åker c, fält n|Feld n
campo m|campagne f|countryside|landet|campagna f|landsbygd c|Land n
paisaje m|paysage m|landscape|landskap n|paesaggio m|landskap n|Landschaft f
piedra f|pierre f|stone|stein m|pietra f, sasso m|sten c|Stein m
roca f|rocher m|rock|klippe f, stein m|roccia f|klippa c, sten c|Felsen m
arena f|sable m|sand|sand m|sabbia f|sand c|Sand m
barro m|boue f|mud|gjørme f|fango m|lera c|Schlamm m
metal m|métal m|metal|metall n|metallo m|metall c|Metall n
hierro m|fer m|iron|jern n|ferro m|järn n|Eisen n
acero m|acier m|steel|stål n|acciaio m|stål n|Stahl m
oro m|or m|gold|gull n|oro m|guld n|Gold n
plata f|argent m|silver|sølv n|argento m|silver n|Silber n
madera f|bois m|wood|tre n|legno m, legna f|trä n, ved c|Holz n
vidrio m, cristal m|verre m|glass|glass n|vetro m|glas n|Glas n
plástico m|plastique m|plastic|plast m|plastica f|plast c|Plastik n, Kunststoff m
gas m|gaz m|gas|gass m|gas m|gas c|Gas n
carbón m|charbon m|coal|kull n|carbone m|kol n|Kohle f
árbol m|arbre m|tree|tre n|albero m|träd n|Baum m
planta f|plante f|plant|plante f|pianta f|växt c, planta c|Pflanze f
flor f|fleur f|flower|blomst m|fiore m|blomma c|Blume f, Blüte f
rosa f|rose f|rose|rose f|rosa f|ros c|Rose f
hierba f|herbe f|grass|gress n|erba f|gräs n|Gras n
rama f|branche f|branch|gren m|ramo m|gren c|Ast m, Zweig m
raíz f|racine f|root|rot f|radice f|rot c|Wurzel f
semilla f|graine f|seed|frø n|seme m|frö n|Samen m
trigo m|blé m|wheat|hvete m|grano m, frumento m|vete n|Weizen m
animal m|animal m|animal|dyr n|animale m|djur n|Tier n
mascota f|animal de compagnie m|pet|kjæledyr n|animale domestico m|husdjur n|Haustier n
perro x|chien x|dog|hund m|cane m|hund c|Hund m
gato x|chat x|cat|katt m|gatto m|katt c|Katze f
pájaro m|oiseau m|bird|fugl m|uccello m|fågel c|Vogel m
ave f|volaille f|poultry, bird|fjærkre n, fugl m|pollame m, uccello m|fjäderfä n, fågel c|Geflügel n
pez m|poisson m|fish|fisk m|pesce m|fisk c|Fisch m
caballo m|cheval m|horse|hest m|cavallo m|häst c|Pferd n
vaca f|vache f|cow|ku f|mucca f, vacca f|ko c|Kuh f
toro m|taureau m|bull|okse m|toro m|tjur c|Stier m, Bulle m
cerdo x|cochon m|pig|gris m|maiale m|gris c|Schwein n
oveja f|mouton m|sheep|sau m|pecora f|får n|Schaf n
cordero m|agneau m|lamb|lam n|agnello m|lamm n|Lamm n
cabra f|chèvre f|goat|geit f|capra f|get c|Ziege f
gallina f|poule f|hen|høne f|gallina f|höna c|Henne f, Huhn n
gallo m|coq m|cock, rooster|hane m|gallo m|tupp c|Hahn m
pato m|canard m|duck|and f|anatra f|anka c|Ente f
conejo m|lapin m|rabbit|kanin m|coniglio m|kanin c|Kaninchen n
rata f|rat m|rat|rotte f|ratto m|råtta c|Ratte f
lobo x|loup x|wolf|ulv m|lupo m|varg c|Wolf m
zorro m|renard m|fox|rev m|volpe f|räv c|Fuchs m
oso x|ours m|bear|bjørn m|orso m|björn c|Bär m
león x|lion x|lion|løve f|leone m|lejon n|Löwe m
tigre m|tigre m|tiger|tiger m|tigre f|tiger c|Tiger m
elefante m|éléphant m|elephant|elefant m|elefante m|elefant c|Elefant m
mono x|singe m|monkey|ape m|scimmia f|apa c|Affe m
serpiente f|serpent m|snake|slange m|serpente m|orm c|Schlange f
rana f|grenouille f|frog|frosk m|rana f|groda c|Frosch m
tortuga f|tortue f|turtle, tortoise|skilpadde f|tartaruga f|sköldpadda c|Schildkröte f
insecto m|insecte m|insect|insekt n|insetto m|insekt c|Insekt n
mosca f|mouche f|fly|flue f|mosca f|fluga c|Fliege f
mosquito m|moustique m|mosquito|mygg m|zanzara f|mygga c|Mücke f
abeja f|abeille f|bee|bie f|ape f|bi n|Biene f
mariposa f|papillon m|butterfly|sommerfugl m|farfalla f|fjäril c|Schmetterling m
hormiga f|fourmi f|ant|maur m|formica f|myra c|Ameise f
araña f|araignée f|spider|edderkopp m|ragno m|spindel c|Spinne f
ballena f|baleine f|whale|hval m|balena f|val c|Wal m
tiburón m|requin m|shark|hai m|squalo m|haj c|Hai m
ala f|aile f|wing|vinge m|ala f|vinge c|Flügel m
pluma f|plume f|feather|fjær f|piuma f, penna f|fjäder c|Feder f
granja f|ferme f|farm|gård m|fattoria f|gård c, bondgård c|Bauernhof m
cosecha f|récolte f|harvest|avling f|raccolto m|skörd c|Ernte f
acción f|action f|action|handling f|azione f|handling c|Handlung f
acción f|action f|share|aksje m|azione f|aktie c|Aktie f
actividad f|activité f|activity|aktivitet m|attività f|aktivitet c|Aktivität f, Tätigkeit f
acto m|acte m|act|handling f|atto m|handling c, akt c|Akt m, Tat f
actitud f|attitude f|attitude|holdning f|atteggiamento m|attityd c, inställning c|Haltung f, Einstellung f
acceso m|accès m|access|adgang m|accesso m|tillträde n, tillgång c|Zugang m, Zutritt m
aspecto m|aspect m|aspect, look|side f, utseende n|aspetto m|aspekt c, utseende n|Aspekt m, Aussehen n
apariencia f|apparence f|appearance|utseende n|apparenza f, aspetto m|utseende n|Aussehen n
ausencia f|absence f|absence|fravær n|assenza f|frånvaro c|Abwesenheit f
presencia f|présence f|presence|nærvær n|presenza f|närvaro c|Anwesenheit f
aumento m|augmentation f|increase|økning m|aumento m|ökning c|Zunahme f, Erhöhung f
reducción f|réduction f|reduction|reduksjon m|riduzione f|minskning c|Reduzierung f, Verringerung f
autoridad f|autorité f|authority|myndighet f|autorità f|myndighet c|Behörde f, Autorität f
aventura f|aventure f|adventure|eventyr n|avventura f|äventyr n|Abenteuer n
ambiente m|ambiance f, atmosphère f|atmosphere|stemning m|atmosfera f|stämning c, atmosfär c|Stimmung f, Atmosphäre f
base f|base f|base, basis|grunnlag n, base m|base f|bas c, grund c|Basis f, Grundlage f
bandera f|drapeau m|flag|flagg n|bandiera f|flagga c|Fahne f, Flagge f
búsqueda f|recherche f|search|leting f, søk n|ricerca f|sökning c, sökande n|Suche f
calidad f|qualité f|quality|kvalitet m|qualità f|kvalitet c|Qualität f
cualidad f|qualité f|quality|egenskap m|qualità f|egenskap c|Eigenschaft f
capacidad f|capacité f|capacity, ability|evne f, kapasitet m|capacità f|förmåga c, kapacitet c|Fähigkeit f, Kapazität f
habilidad f|compétence f, habileté f|skill|ferdighet f|abilità f|färdighet c, skicklighet c|Fertigkeit f, Geschick n
característica f|caractéristique f|feature|kjennetegn n|caratteristica f|kännetecken n|Merkmal n
caso m|cas m|case|tilfelle n|caso m|fall n|Fall m
categoría f|catégorie f|category|kategori m|categoria f|kategori c|Kategorie f
certeza f|certitude f|certainty|visshet f|certezza f|visshet c|Gewissheit f
circunstancia f|circonstance f|circumstance|omstendighet f|circostanza f|omständighet c|Umstand m
combinación f|combinaison f|combination|kombinasjon m|combinazione f|kombination c|Kombination f
comentario m|commentaire m|comment|kommentar m|commento m|kommentar c|Kommentar m
comparación f|comparaison f|comparison|sammenligning f|confronto m, paragone m|jämförelse c|Vergleich m
competencia f|concurrence f|competition|konkurranse m|concorrenza f, competizione f|konkurrens c|Wettbewerb m, Konkurrenz f
concurso m|concours m|contest|konkurranse m|concorso m|tävling c|Wettbewerb m
comunidad f|communauté f|community|fellesskap n, samfunn n|comunità f|gemenskap c|Gemeinschaft f, Gemeinde f
concepto m|concept m|concept|begrep n|concetto m|begrepp n|Begriff m, Konzept n
condición f|condition f|condition|betingelse m, forhold n|condizione f|villkor n|Bedingung f
conducta f|conduite f|conduct|oppførsel m|condotta f|uppförande n|Benehmen n
conexión f|connexion f, lien m|connection|forbindelse m|connessione f|förbindelse c, anslutning c|Verbindung f
construcción f|construction f|construction|bygging f|costruzione f|bygge n, konstruktion c|Bau m, Konstruktion f
contacto m|contact m|contact|kontakt m|contatto m|kontakt c|Kontakt m
contenido m|contenu m|content|innhold n|contenuto m|innehåll n|Inhalt m
contexto m|contexte m|context|sammenheng m|contesto m|sammanhang n|Zusammenhang m, Kontext m
creación f|création f|creation|skapelse m|creazione f|skapelse c, skapande n|Schöpfung f, Schaffung f
crecimiento m|croissance f|growth|vekst m|crescita f|tillväxt c|Wachstum n
creencia f|croyance f|belief|tro f|credenza f|tro c|Glaube m
crítica f|critique f|criticism|kritikk m|critica f|kritik c|Kritik f
culpa f|faute f, culpabilité f|fault, guilt|skyld f|colpa f|skuld c|Schuld f
daño m|dommage m, dégât m|damage|skade m|danno m|skada c|Schaden m
descripción f|description f|description|beskrivelse m|descrizione f|beskrivning c|Beschreibung f
desarrollo m|développement m|development|utvikling f|sviluppo m|utveckling c|Entwicklung f
destino m|destin m|destiny, fate|skjebne m|destino m|öde n|Schicksal n
destino m|destination f|destination|reisemål n|destinazione f|resmål n, destination c|Ziel n, Reiseziel n
detalle m|détail m|detail|detalj m|dettaglio m, particolare m|detalj c|Detail n, Einzelheit f
diferencia f|différence f|difference|forskjell m|differenza f|skillnad c|Unterschied m
dificultad f|difficulté f|difficulty|vanskelighet f|difficoltà f|svårighet c|Schwierigkeit f
distribución f|distribution f|distribution|fordeling f|distribuzione f|fördelning c|Verteilung f
diversión f|amusement m|fun|moro f|divertimento m|nöje n|Spaß m
elemento m|élément m|element|element n|elemento m|element n|Element n
encuentro m|rencontre f|meeting, encounter|møte n|incontro m|möte n|Treffen n, Begegnung f
encuesta f|sondage m, enquête f|survey, poll|undersøkelse f|sondaggio m|undersökning c, enkät c|Umfrage f
enfoque m|approche f|approach|tilnærming f|approccio m|tillvägagångssätt n|Ansatz m
entrevista f|entretien m, interview f|interview|intervju n|intervista f|intervju c|Interview n
equilibrio m|équilibre m|balance|balanse m|equilibrio m|balans c, jämvikt c|Gleichgewicht n
escala f|échelle f|scale|skala m|scala f|skala c|Skala f, Maßstab m
escala f|escale f|stopover|mellomlanding f|scalo m|mellanlandning c|Zwischenlandung f
esencia f|essence f|essence|essens m|essenza f|essens c, väsen n|Wesen n
estructura f|structure f|structure|struktur m|struttura f|struktur c|Struktur f
estudio m|étude f|study|studie m|studio m|studie c|Studie f
estudio m|studio m|studio|studio n, hybel m|studio m, monolocale m|studio c, etta c|Studio n
etapa f|étape f|stage|etappe m, fase m|tappa f, fase f|etapp c, fas c|Etappe f, Phase f
evento m, acontecimiento m|événement m|event|begivenhet f|evento m, avvenimento m|händelse c, evenemang n|Ereignis n, Veranstaltung f
evolución f|évolution f|evolution|utvikling f|evoluzione f|utveckling c, evolution c|Entwicklung f, Evolution f
existencia f|existence f|existence|eksistens m|esistenza f|existens c|Existenz f
experiencia f|expérience f|experience|erfaring f, opplevelse m|esperienza f|erfarenhet c, upplevelse c|Erfahrung f, Erlebnis n
experimento m|expérience f|experiment|eksperiment n|esperimento m|experiment n|Experiment n, Versuch m
explicación f|explication f|explanation|forklaring f|spiegazione f|förklaring c|Erklärung f
expresión f|expression f|expression|uttrykk n|espressione f|uttryck n|Ausdruck m
factor m|facteur m|factor|faktor m|fattore m|faktor c|Faktor m
cartero x|facteur x|postman|postbud n|postino x|brevbärare c|Briefträger x
favor m|faveur f, service m|favour|tjeneste m|favore m|tjänst c|Gefallen m
fenómeno m|phénomène m|phenomenon|fenomen n|fenomeno m|fenomen n|Phänomen n
figura f|figure f|figure|figur m|figura f|figur c|Figur f
firma f|signature f|signature|underskrift f|firma f|underskrift c, namnteckning c|Unterschrift f
formación f|formation f|training|opplæring f|formazione f|utbildning c|Ausbildung f
fortuna f|fortune f|fortune|formue m|fortuna f, patrimonio m|förmögenhet c|Vermögen n
fuente f|source f|source|kilde m|fonte f|källa c|Quelle f
fuente f|fontaine f|fountain|fontene m|fontana f|fontän c|Brunnen m
función f|fonction f|function|funksjon m|funzione f|funktion c|Funktion f
ganancia f|gain m|gain|gevinst m|guadagno m|vinst c|Gewinn m
generación f|génération f|generation|generasjon m|generazione f|generation c|Generation f
gesto m|geste m|gesture|gest m|gesto m|gest c|Geste f
golpe m|coup m|blow, hit|slag n|colpo m|slag n|Schlag m
guía b|guide b|guide|guide m|guida f|guide c|Führer m
guía f|guide m|guidebook|reisehåndbok f|guida f|guidebok c|Reiseführer m
hecho m|fait m|fact|faktum n|fatto m|faktum n|Tatsache f, Fakt m
héroe m|héros m|hero|helt m|eroe m|hjälte c|Held x
identidad f|identité f|identity|identitet m|identità f|identitet c|Identität f
importancia f|importance f|importance|viktighet f|importanza f|betydelse c, vikt c|Wichtigkeit f, Bedeutung f
impresión f|impression f|impression|inntrykk n|impressione f|intryck n|Eindruck m
individuo m|individu m|individual|individ n|individuo m|individ c|Individuum n
influencia f|influence f|influence|innflytelse m|influenza f|inflytande n|Einfluss m
inicio m|début m|start|start m|inizio m|start c|Start m, Beginn m
intención f|intention f|intention|hensikt m|intenzione f|avsikt c|Absicht f
propósito m|but m|purpose|hensikt m, formål n|scopo m, proposito m|syfte n|Zweck m
intento m|tentative f, essai m|attempt|forsøk n|tentativo m|försök n|Versuch m
introducción f|introduction f|introduction|innledning f|introduzione f|inledning c|Einleitung f, Einführung f
llanto m|pleurs m|crying|gråt m|pianto m|gråt c|Weinen n
marca f|marque f|brand|merke n|marca f, marchio m|märke n|Marke f
marca f|marque f|mark|merke n, spor n|segno m|märke n, spår n|Zeichen n, Spur f
huella f|trace f, empreinte f|trace, footprint|spor n, fotavtrykk n|traccia f, impronta f|spår n, fotspår n|Spur f, Fußabdruck m
masa f|masse f|mass|masse m|massa f|massa c|Masse f
masa f|pâte f|dough|deig m|impasto m|deg c|Teig m
material m|matériel m, matériau m|material|materiale n|materiale m|material n|Material n
materia f|matière f|matter|stoff n, materie m|materia f|materia c, ämne n|Materie f, Stoff m
mayoría f|majorité f, plupart f|majority|flertall n|maggioranza f|majoritet c, flertal n|Mehrheit f
minoría f|minorité f|minority|mindretall n|minoranza f|minoritet c|Minderheit f
medida f|mesure f|measure|tiltak n, mål n|misura f, provvedimento m|åtgärd c, mått n|Maßnahme f, Maß n
mejora f|amélioration f|improvement|forbedring f|miglioramento m|förbättring c|Verbesserung f
método m|méthode f|method|metode m|metodo m|metod c|Methode f
misterio m|mystère m|mystery|mysterium n|mistero m|mysterium n|Geheimnis n, Rätsel n
modelo m|modèle m|model|modell m|modello m|modell c|Modell n
movimiento m|mouvement m|movement|bevegelse m|movimento m|rörelse c|Bewegung f
montón m|tas m|pile, heap|haug m|mucchio m|hög c|Haufen m
necesidad f|besoin m, nécessité f|need|behov n|bisogno m, necessità f|behov n|Bedürfnis n, Bedarf m
obstáculo m|obstacle m|obstacle|hindring f|ostacolo m|hinder n|Hindernis n
operador x|opérateur x|operator|operatør m|operatore x|operatör c|Betreiber x
organización f|organisation f|organization|organisasjon m|organizzazione f|organisation c|Organisation f
origen m|origine f|origin|opprinnelse m|origine f|ursprung n|Ursprung m, Herkunft f
pausa f|pause f|break, pause|pause m|pausa f|paus c, rast c|Pause f
descanso m|repos m|rest|hvile m|riposo m|vila c|Ruhe f, Erholung f
pérdida f|perte f|loss|tap n|perdita f|förlust c|Verlust m
período m, periodo m|période f|period|periode m|periodo m|period c|Zeitraum m, Periode f
permiso m|permission f|permission|tillatelse m|permesso m|tillstånd n, tillåtelse c|Erlaubnis f, Genehmigung f
permiso m, carné m|permis m|licence, permit|tillatelse m, førerkort n|patente f, licenza f|körkort n, licens c|Führerschein m, Lizenz f
perspectiva f|perspective f|perspective|perspektiv n|prospettiva f|perspektiv n|Perspektive f
posición f|position f|position|posisjon m|posizione f|position c, läge n|Position f, Lage f
práctica f|pratique f|practice|praksis m, øvelse m|pratica f|övning c, praktik c|Praxis f, Übung f
pregunta f, cuestión f|question f|question, issue|spørsmål n|questione f|fråga c|Frage f
presión f|pression f|pressure|press n, trykk n|pressione f|tryck n, press c|Druck m
prioridad f|priorité f|priority|prioritet m|priorità f|prioritet c|Priorität f
procedimiento m|procédure f|procedure|framgangsmåte m|procedura f, procedimento m|förfarande n, procedur c|Verfahren n
proceso m|processus m|process|prosess m|processo m|process c|Prozess m, Vorgang m
producción f|production f|production|produksjon m|produzione f|produktion c|Produktion f
producto m|produit m|product|produkt n|prodotto m|produkt c|Produkt n
progreso m|progrès m|progress|framskritt n|progresso m|framsteg n|Fortschritt m
promesa f|promesse f|promise|løfte n|promessa f|löfte n|Versprechen n
propiedad f|propriété f|property|eiendom m|proprietà f|egendom c|Eigentum n
propuesta f|proposition f|proposal|forslag n|proposta f|förslag n|Vorschlag m
sugerencia f|suggestion f|suggestion|forslag n|suggerimento m|förslag n|Vorschlag m
protección f|protection f|protection|beskyttelse f|protezione f|skydd n|Schutz m
prueba f|essai m|trial, try|prøve m|prova f|försök n|Versuch m, Probe f
punto de vista m|point de vue m|point of view|synspunkt n|punto di vista m|synpunkt c, synvinkel c|Standpunkt m
queja f|plainte f|complaint|klage m|reclamo m, lamentela f|klagomål n|Beschwerde f, Klage f
reacción f|réaction f|reaction|reaksjon m|reazione f|reaktion c|Reaktion f
realidad f|réalité f|reality|virkelighet f|realtà f|verklighet c|Wirklichkeit f, Realität f
récord m|record m|record|rekord m|record m, primato m|rekord n|Rekord m
disco m|disque m|record, disc|plate f|disco m|skiva c|Schallplatte f, Platte f
recurso m|ressource f|resource|ressurs m|risorsa f|resurs c|Ressource f
reflejo m|reflet m|reflection|speilbilde n|riflesso m|spegelbild n|Spiegelbild n
reforma f|réforme f|reform|reform f|riforma f|reform c|Reform f
relación f|relation f, rapport m|relationship, relation|forhold n|rapporto m, relazione f|förhållande n, relation c|Beziehung f, Verhältnis n
informe m|rapport m|report|rapport m|rapporto m, relazione f|rapport c|Bericht m
representante b|représentant x|representative|representant m|rappresentante b|representant c|Vertreter x
requisito m|exigence f|requirement|krav n|requisito m|krav n|Voraussetzung f, Anforderung f
demanda f|demande f|demand, request|etterspørsel m, forespørsel m|domanda f, richiesta f|efterfrågan c, begäran c|Nachfrage f, Forderung f
solicitud f|demande f, candidature f|application|søknad m|domanda f, richiesta f|ansökan c|Antrag m, Bewerbung f
oferta f|offre f|offer|tilbud n|offerta f|erbjudande n|Angebot n
reserva f|réservation f|reservation, booking|reservasjon m|prenotazione f|bokning c, reservation c|Reservierung f, Buchung f
resto m|reste m|rest, remainder|rest m|resto m|rest c|Rest m
resumen m|résumé m|summary|sammendrag n|riassunto m|sammanfattning c|Zusammenfassung f
reto m, desafío m|défi m|challenge|utfordring f|sfida f|utmaning c|Herausforderung f
revolución f|révolution f|revolution|revolusjon m|rivoluzione f|revolution c|Revolution f
ritmo m|rythme m|rhythm, pace|rytme m, tempo n|ritmo m|rytm c, takt c|Rhythmus m, Tempo n
sensación f|sensation f|sensation|følelse m, fornemmelse m|sensazione f|känsla c, förnimmelse c|Empfindung f, Gefühl n
señal f|signal m, signe m|sign, signal|tegn n, signal n|segno m, segnale m|tecken n, signal c|Zeichen n, Signal n
serie f|série f|series|serie m|serie f|serie c|Serie f, Reihe f
servicio m|service m|service|tjeneste m, service m|servizio m|tjänst c, service c|Dienst m, Service m
sistema m|système m|system|system n|sistema m|system n|System n
situación f|situation f|situation|situasjon m|situazione f|situation c|Situation f, Lage f
sobreviviente b|survivant x|survivor|overlevende m|sopravvissuto x|överlevande c|Überlebende b
símbolo m|symbole m|symbol|symbol n|simbolo m|symbol c|Symbol n
técnica f|technique f|technique|teknikk m|tecnica f|teknik c|Technik f
tema m|sujet m, thème m|subject, topic|tema n, emne n|tema m, argomento m|ämne n, tema n|Thema n
tendencia f|tendance f|trend, tendency|tendens m|tendenza f|tendens c, trend c|Tendenz f, Trend m
teoría f|théorie f|theory|teori m|teoria f|teori c|Theorie f
tesoro m|trésor m|treasure|skatt m|tesoro m|skatt c|Schatz m
testimonio m|témoignage m|testimony|vitnesbyrd n|testimonianza f|vittnesmål n|Zeugnis n, Aussage f
tono m|ton m|tone|tone m|tono m|ton c|Ton m
transporte m|transport m|transport|transport m|trasporto m|transport c|Transport m
unidad f|unité f|unit, unity|enhet f|unità f|enhet c|Einheit f
uso m|usage m, utilisation f|use|bruk m|uso m|användning c, bruk n|Gebrauch m, Verwendung f
variedad f|variété f|variety|variasjon m, utvalg n|varietà f|variation c, mångfald c|Vielfalt f, Sorte f
ventaja f|avantage m|advantage|fordel m|vantaggio m|fördel c|Vorteil m
desventaja f|inconvénient m|disadvantage, drawback|ulempe f|svantaggio m|nackdel c|Nachteil m
versión f|version f|version|versjon m|versione f|version c|Version f, Fassung f
vista f|vue f|view, sight|utsikt m, syn n|vista f|utsikt c, syn c|Aussicht f, Sicht f
mirada f|regard m|look, gaze|blikk n|sguardo m|blick c|Blick m
voluntad f|volonté f|will|vilje m|volontà f|vilja c|Wille m
zona f|zone f|zone, area|område n, sone m|zona f|område n, zon c|Zone f, Gebiet n
área f|domaine m|area, field|område n, felt n|area f, settore m|område n, yta c|Bereich m, Gebiet n
agujero m, hueco m|trou m|hole|hull n|buco m, foro m|hål n|Loch n
aguja f|aiguille f|needle|nål f|ago m|nål c|Nadel f
hilo m|fil m|thread|tråd m|filo m|tråd c|Faden m
cable m|câble m|cable|kabel m, ledning m|cavo m|kabel c, sladd c|Kabel n
tubo m|tube m|tube|rør n|tubo m|rör n|Rohr n, Röhre f
pipa f|pipe f|pipe|pipe f|pipa f|pipa c|Pfeife f
cigarrillo m|cigarette f|cigarette|sigarett m|sigaretta f|cigarett c|Zigarette f
vela f|bougie f|candle|stearinlys n|candela f|ljus n, stearinljus n|Kerze f
vela f|voile f|sail|seil n|vela f|segel n|Segel n
tapa f|couvercle m|lid|lokk n|coperchio m|lock n|Deckel m
portada f|couverture f|cover|forside f, omslag n|copertina f|omslag n, framsida c|Titelseite f, Umschlag m
cadena f|chaîne f|chain|kjede n|catena f|kedja c|Kette f
cadena f, canal m|chaîne f|channel|kanal m|canale m|kanal c|Sender m, Kanal m
canal m|canal m|canal|kanal m|canale m|kanal c|Kanal m
campana f|cloche f|bell|klokke f, bjelle f|campana f|klocka c, bjällra c|Glocke f
timbre m|sonnette f|doorbell|dørklokke f|campanello m|dörrklocka c|Klingel f
cruz f|croix f|cross|kors n|croce f|kors n|Kreuz n
flecha f|flèche f|arrow|pil f|freccia f|pil c|Pfeil m
espada f|épée f|sword|sverd n|spada f|svärd n|Schwert n
corona f|couronne f|crown|krone f|corona f|krona c|Krone f
máscara f, mascarilla f|masque m|mask|maske f|maschera f, mascherina f|mask c|Maske f
fantasma m|fantôme m|ghost|spøkelse n|fantasma m|spöke n|Gespenst n, Geist m
monstruo m|monstre m|monster|monster n|mostro m|monster n|Monster n
bruja f|sorcière f|witch|heks f|strega f|häxa c|Hexe f
magia f|magie f|magic|magi m|magia f|magi c|Magie f, Zauber m
hada f|fée f|fairy|fe m|fata f|fe c|Fee f
cuento de hadas m|conte de fées m|fairy tale|eventyr n|fiaba f, favola f|saga c|Märchen n
circo m|cirque m|circus|sirkus n|circo m|cirkus c|Zirkus m
desfile m|défilé m|parade|parade m|sfilata f, parata f|parad c|Parade f, Umzug m
carnaval m|carnaval m|carnival|karneval n|carnevale m|karneval c|Karneval m
ceremonia f|cérémonie f|ceremony|seremoni m|cerimonia f|ceremoni c|Zeremonie f
funeral m, entierro m|enterrement m, funérailles f|funeral|begravelse m|funerale m|begravning c|Beerdigung f
tumba f|tombe f|grave, tomb|grav f|tomba f|grav c|Grab n
cementerio m|cimetière m|cemetery|gravplass m|cimitero m|kyrkogård c|Friedhof m
gracias f|merci m|thanks|takk m|grazie m|tack n|Dank m
disculpa f|excuse f, excuses f|apology|unnskyldning f|scusa f|ursäkt c|Entschuldigung f
excusa f|excuse f|excuse|unnskyldning f|scusa f|ursäkt c, bortförklaring c|Ausrede f
saludo m|salutation f, salut m|greeting|hilsen m|saluto m|hälsning c|Gruß m
perdón m|pardon m|forgiveness|tilgivelse m|perdono m|förlåtelse c|Vergebung f
bienvenida f|accueil m, bienvenue f|welcome|velkomst m|benvenuto m, accoglienza f|välkomnande n|Empfang m
humano x|être humain m|human being|menneske n|essere umano m, umano x|människa c|Mensch m
humanidad f|humanité f|humanity|menneskehet f|umanità f|mänsklighet c|Menschheit f, Menschlichkeit f
hombre lobo m|loup-garou m|werewolf|varulv m|lupo mannaro m|varulv c|Werwolf m
multitud f|foule f|crowd|folkemengde m|folla f|folkmassa c|Menschenmenge f
lector x|lecteur x|reader|leser m|lettore x|läsare c|Leser x
lectura f|lecture f|reading|lesing f|lettura f|läsning c|Lesen n, Lektüre f
escritura f|écriture f|writing|skriving f, skrift f|scrittura f|skrivande n, skrift c|Schreiben n, Schrift f
oyente b|auditeur x|listener|lytter m|ascoltatore x|lyssnare c|Zuhörer x
orador x|orateur x|speaker|taler m|oratore x|talare c|Redner x
altavoz m|haut-parleur m|loudspeaker|høyttaler m|altoparlante m|högtalare c|Lautsprecher m
capítulo m|chapitre m|chapter|kapittel n|capitolo m|kapitel n|Kapitel n
párrafo m|paragraphe m|paragraph|avsnitt n|paragrafo m|stycke n|Absatz m
columna f|colonne f|column|kolonne m, søyle f|colonna f|kolumn c, pelare c|Spalte f, Säule f
tabla f|tableau m|table|tabell m|tabella f|tabell c|Tabelle f
tabla f|planche f|board, plank|planke m|asse f, tavola f|planka c, bräda c|Brett n
gráfico m|graphique m|chart, graph|graf m, diagram n|grafico m|diagram n, graf c|Diagramm n, Grafik f
esquema m|schéma m|diagram, outline|skjema n, skisse m|schema m|schema n, skiss c|Schema n, Skizze f
cifra f|chiffre m|figure, digit|siffer n, tall n|cifra f|siffra c|Ziffer f
porcentaje m|pourcentage m|percentage|prosentandel m|percentuale f|procentandel c|Prozentsatz m
promedio m, media f|moyenne f|average|gjennomsnitt n|media f|genomsnitt n|Durchschnitt m
suma f|somme f|sum|sum m|somma f|summa c|Summe f
estadística f|statistique f|statistics|statistikk m|statistica f|statistik c|Statistik f
fórmula f|formule f|formula|formel m|formula f|formel c|Formel f
ángulo m|angle m|angle|vinkel m|angolo m|vinkel c|Winkel m
superficie f|surface f|surface|overflate f|superficie f|yta c|Oberfläche f, Fläche f
volumen m|volume m|volume|volum n|volume m|volym c|Volumen n, Lautstärke f
encanto m|charme m|charm|sjarm m|fascino m|charm c|Charme m
generosidad f|générosité f|generosity|gavmildhet f|generosità f|generositet c|Großzügigkeit f
amabilidad f|gentillesse f|kindness|vennlighet f|gentilezza f|vänlighet c|Freundlichkeit f
honestidad f|honnêteté f|honesty|ærlighet f|onestà f|ärlighet c|Ehrlichkeit f
curiosidad f|curiosité f|curiosity|nysgjerrighet f|curiosità f|nyfikenhet c|Neugier f
soledad f|solitude f|loneliness, solitude|ensomhet f|solitudine f|ensamhet c|Einsamkeit f
sabiduría f|sagesse f|wisdom|visdom m|saggezza f|visdom c|Weisheit f
tontería f|bêtise f|nonsense, silly thing|tull n, dumhet f|sciocchezza f|nonsens n, dumhet c|Unsinn m, Dummheit f
locura f|folie f|madness|galskap m|follia f, pazzia f|galenskap c, vansinne n|Wahnsinn m
pesadilla f|cauchemar m|nightmare|mareritt n|incubo m|mardröm c|Albtraum m
estrés m|stress m|stress|stress n|stress m|stress c|Stress m
depresión f|dépression f|depression|depresjon m|depressione f|depression c|Depression f
hoguera f|feu de camp m|bonfire, campfire|bål n|falò m|brasa c, bål n|Lagerfeuer n
infección f|infection f|infection|infeksjon m|infezione f|infektion c|Infektion f
corte m|coupure f, coupe f|cut|kutt n|taglio m|skärsår n, snitt n|Schnitt m
corte f|cour f|court|hoff n, domstol m|corte f|hov n, domstol c|Hof m
muestra f|échantillon m|sample|prøve m|campione m|prov n|Probe f, Muster n
subida f|montée f, hausse f|rise, climb|stigning f|salita f|stigning c|Anstieg m, Aufstieg m
bajada f|descente f, baisse f|descent, drop|nedgang m|discesa f|nedgång c, nedstigning c|Abstieg m, Rückgang m
caída f|chute f|fall|fall n|caduta f|fall n|Fall m, Sturz m
salto m|saut m|jump|hopp n|salto m|hopp n|Sprung m
lanzamiento m|lancement m|launch|lansering f, oppskyting f|lancio m|lansering c, uppskjutning c|Start m, Einführung f
cohete m|fusée f|rocket|rakett m|razzo m|raket c|Rakete f
nave espacial f|vaisseau spatial m|spaceship|romskip n|astronave f|rymdskepp n|Raumschiff n
universo m|univers m|universe|univers n|universo m|universum n|Universum n
robot m|robot m|robot|robot m|robot m|robot c|Roboter m
arroyo m|ruisseau m|stream|bekk m|ruscello m|bäck c|Bach m
cascada f|cascade f, chute d'eau f|waterfall|foss m|cascata f|vattenfall n|Wasserfall m
pozo m|puits m|well|brønn m|pozzo m|brunn c|Brunnen m
orilla f|rive f, bord m|shore, bank|bredd m, strandkant m|riva f|strand c|Ufer n
puesta de sol f|coucher de soleil m|sunset|solnedgang m|tramonto m|solnedgång c|Sonnenuntergang m
amanecer m|aube f, lever du soleil m|dawn, sunrise|daggry n, soloppgang m|alba f|gryning c, soluppgång c|Morgendämmerung f, Sonnenaufgang m
anochecer m|crépuscule m|dusk|skumring f|crepuscolo m|skymning c|Abenddämmerung f
gota f|goutte f|drop|dråpe m|goccia f|droppe c|Tropfen m
charco m|flaque f|puddle|sølepytt m|pozzanghera f|vattenpöl c|Pfütze f
mancha f|tache f|stain, spot|flekk m|macchia f|fläck c|Fleck m
burbuja f|bulle f|bubble|boble f|bolla f|bubbla c|Blase f
rasgo m|trait m|trait|trekk n|tratto m|drag n|Zug m
arruga f|ride f|wrinkle|rynke f|ruga f|rynka c|Falte f
cicatriz f|cicatrice f|scar|arr n|cicatrice f|ärr n|Narbe f
puño m|poing m|fist|neve m|pugno m|knytnäve c, näve c|Faust f
rueda de prensa f|conférence de presse f|press conference|pressekonferanse m|conferenza stampa f|presskonferens c|Pressekonferenz f
prensa f|presse f|press|presse f|stampa f|press c|Presse f
ayudante b|assistant x|assistant|assistent m|assistente b, aiutante b|assistent c|Assistent x, Helfer x
cobarde b|lâche b|coward|feiging m|codardo x, vigliacco x|fegis c|Feigling m
genio m|génie m|genius|geni n|genio m|geni n|Genie n
idiota b|idiot x|idiot|idiot m|idiota b|idiot c|Idiot x
tonto x|imbécile b|fool|tosk m|sciocco x|dumbom c|Dummkopf m
loco x|fou x|madman|gal person|pazzo x, matto x|galning c|Verrückte b
`;
