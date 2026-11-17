/**
 * Aircraft registry for the FLLY educational parts-catalogue generator.
 *
 * DATA PROVENANCE / DISCLAIMER
 * ---------------------------
 * All values below are PUBLIC REFERENCE FIGURES gathered from widely published
 * sources (principally the Wikipedia articles cited in the `wiki` column).
 * They are APPROXIMATE, rounded for teaching purposes, and are NOT
 * manufacturer data, type-certificated specifications, or engineering input.
 *
 * VERIFY EVERY FIGURE against the cited Wikipedia article (and, for any real
 * engineering use, against the type certificate / manufacturer's data sheet)
 * BEFORE relying on it. Where a value is genuinely uncertain it has been
 * rounded sensibly or set to 0. In particular:
 *   - `thrustKN` is per engine, dry or with afterburner where applicable;
 *     it is 0 for piston/propeller aircraft and where no single figure is
 *     meaningful (e.g. vectored-thrust engines).
 *   - `sweep` is the wing leading-edge sweep in degrees; it is 0 for straight
 *     wings, variable-geometry wings, flying wings and where genuinely unsure.
 *
 * The compact pipe-delimited `RAW` string is parsed once at module load into
 * the typed `AIRCRAFT_REGISTRY`. One line == one aircraft, fields in the exact
 * order documented on `AircraftSpec` below.
 */

export interface AircraftSpec {
  id: string;          // stable slug, e.g. 'f22'
  short: string;       // e.g. 'F-22 Raptor'
  maker: string;       // e.g. 'Lockheed Martin / Boeing'
  country: string;     // e.g. 'USA'
  role: 'fighter' | 'attack' | 'bomber' | 'airliner' | 'transport' | 'trainer' | 'ga' | 'recon' | 'vtol';
  year: number;        // first flight year
  span: number;        // wingspan in metres (approx public figure)
  length: number;      // length in metres
  wingArea: number;    // wing area m^2
  emptyMass: number;   // kg
  mtow: number;        // kg
  engines: number;     // engine count
  engine: string;      // engine model name, e.g. 'Pratt & Whitney F119'
  thrustKN: number;    // per-engine dry/afterburning thrust kN, or 0 if piston/unknown
  sweep: number;       // wing leading-edge sweep degrees, 0 if unknown
  wiki: string;        // Wikipedia article slug for verification
}

/**
 * One aircraft per line:
 *   id|short|maker|country|role|year|span|length|wingArea|emptyMass|mtow|engines|engine|thrustKN|sweep|wiki
 * Pipe characters inside engine names are avoided by using '/' instead.
 */
const RAW = `
f22|F-22 Raptor|Lockheed Martin / Boeing|USA|fighter|1997|18.9|18.9|78.0|19700|38000|2|Pratt & Whitney F119|156|42|Lockheed_Martin_F-22_Raptor
f16|F-16 Fighting Falcon|General Dynamics / Lockheed Martin|USA|fighter|1974|9.96|15.09|27.87|8573|19100|1|Pratt & Whitney F100|129|40|General_Dynamics_F-16_Fighting_Falcon
f15|F-15 Eagle|McDonnell Douglas|USA|fighter|1972|13.05|19.43|56.5|12700|30800|2|Pratt & Whitney F100|111|45|McDonnell_Douglas_F-15_Eagle
f14|F-14 Tomcat|Grumman|USA|fighter|1970|19.55|19.1|52.5|19800|33700|2|General Electric F110|124|0|Grumman_F-14_Tomcat
fa18|F/A-18 Hornet|McDonnell Douglas|USA|fighter|1978|12.31|17.07|37.16|10455|23500|2|General Electric F404|79|20|McDonnell_Douglas_F/A-18_Hornet
fa18ef|F/A-18E/F Super Hornet|Boeing|USA|fighter|1995|13.62|18.31|46.45|14552|29937|2|General Electric F414|98|20|Boeing_F/A-18E/F_Super_Hornet
f35|F-35 Lightning II|Lockheed Martin|USA|fighter|2006|10.7|15.7|42.7|13100|31800|1|Pratt & Whitney F135|191|40|Lockheed_Martin_F-35_Lightning_II
kfir|IAI Kfir / F-21|Israel Aircraft Industries|Israel|fighter|1973|8.22|15.65|34.8|7285|16500|1|General Electric J79|83|60|Israel_Aircraft_Industries_Kfir
mig21|MiG-21|Mikoyan-Gurevich|USSR|fighter|1955|7.15|15.5|23.0|5900|13000|1|Tumansky R-11|97|57|Mikoyan-Gurevich_MiG-21
mig23|MiG-23|Mikoyan-Gurevich|USSR|fighter|1967|14.0|16.5|37.3|9595|20700|1|Khatchaturov R-35|127|0|Mikoyan-Gurevich_MiG-23
mig29|MiG-29|Mikoyan|USSR|fighter|1977|11.36|17.32|38.0|11000|21000|2|Klimov RD-33|81|42|Mikoyan_MiG-29
mig31|MiG-31|Mikoyan|USSR|fighter|1975|15.4|22.62|61.6|21800|46000|2|Aviadvigatel D-30|152|30|Mikoyan_MiG-31
su27|Sukhoi Su-27|Sukhoi|USSR / Russia|fighter|1977|14.7|21.9|62.0|17500|33000|2|Saturn AL-31|123|32|Sukhoi_Su-27
su30|Sukhoi Su-30|Sukhoi|Russia|fighter|1989|14.7|21.9|62.0|17700|34500|2|Saturn AL-31|123|32|Sukhoi_Su-30
su35|Sukhoi Su-35|Sukhoi|Russia|fighter|2008|15.3|22.18|65.0|19000|41000|2|Saturn AL-41|142|32|Sukhoi_Su-35
su57|Sukhoi Su-57|Sukhoi|Russia|fighter|2010|14.5|20.8|78.0|18000|35000|2|Saturn AL-41|147|40|Sukhoi_Su-57
typhoon|Eurofighter Typhoon|Eurofighter consortium|Europe|fighter|1994|10.95|15.96|50.0|11000|23500|2|Eurojet EJ200|90|53|Eurofighter_Typhoon
rafale|Dassault Rafale|Dassault|France|fighter|1986|10.9|15.27|45.7|10300|24500|2|Snecma M88|75|53|Dassault_Rafale
gripen|Saab JAS 39 Gripen|Saab|Sweden|fighter|1988|9.4|14.1|30.0|6622|15000|1|Volvo RM12|80|53|Saab_JAS_39_Gripen
mirage3|Dassault Mirage III|Dassault|France|fighter|1956|8.22|15.03|34.85|7050|13700|1|SNECMA Atar|60|60|Dassault_Mirage_III
mirage2000|Dassault Mirage 2000|Dassault|France|fighter|1978|9.13|14.36|41.0|7500|17000|1|SNECMA M53|95|58|Dassault_Mirage_2000
f104|Lockheed F-104 Starfighter|Lockheed|USA|fighter|1954|6.36|16.66|35.31|6390|14700|1|General Electric J79|69|26|Lockheed_F-104_Starfighter
f4|F-4 Phantom II|McDonnell Douglas|USA|fighter|1958|11.71|19.2|49.2|13757|28000|2|General Electric J79|79|45|McDonnell_Douglas_F-4_Phantom_II
f5|Northrop F-5|Northrop|USA|fighter|1959|8.13|14.45|17.28|4811|11200|2|General Electric J85|22|24|Northrop_F-5
f86|F-86 Sabre|North American Aviation|USA|fighter|1947|11.38|11.43|29.0|5050|9350|1|General Electric J47|27|35|North_American_F-86_Sabre
f100|F-100 Super Sabre|North American Aviation|USA|fighter|1953|11.81|14.23|35.82|9526|15800|1|Pratt & Whitney J57|68|45|North_American_F-100_Super_Sabre
f105|F-105 Thunderchief|Republic Aviation|USA|fighter|1955|10.55|19.63|35.76|12500|23900|1|Pratt & Whitney J75|109|45|Republic_F-105_Thunderchief
f111|F-111 Aardvark|General Dynamics|USA|fighter|1964|19.2|22.4|61.07|21500|41500|2|Pratt & Whitney TF30|93|0|General_Dynamics_F-111_Aardvark
f117|F-117 Nighthawk|Lockheed|USA|fighter|1981|13.2|20.1|84.8|12100|23800|2|General Electric F118|75|40|Lockheed_F-117_Nighthawk
tornado|Panavia Tornado|Panavia|Europe|fighter|1974|13.9|16.72|26.6|14000|28000|2|Turbo-Union RB199|76|0|Panavia_Tornado
tejas|HAL Tejas|Hindustan Aeronautics|India|fighter|2001|8.2|13.2|38.4|6560|13500|1|General Electric F404|83|50|HAL_Tejas
j10|Chengdu J-10|Chengdu Aircraft|China|fighter|1998|9.75|16.9|35.8|9750|22000|1|Shenyang WS-10|132|50|Chengdu_J-10
j20|Chengdu J-20|Chengdu Aircraft|China|fighter|2011|12.88|20.4|73.0|19000|37000|2|Shenyang WS-10|132|48|Chengdu_J-20
jf17|JF-17 Thunder|Chengdu / Pakistan Aeronautical|China / Pakistan|fighter|2003|9.45|14.26|24.5|7080|13500|1|Klimov RD-93|81|42|JF-17_Thunder
f2|Mitsubishi F-2|Mitsubishi Heavy Industries|Japan|fighter|1995|11.1|15.52|34.84|9900|22100|1|General Electric F110|131|33|Mitsubishi_F-2
fa50|KAI FA-50|Korea Aerospace Industries|South Korea|fighter|1992|9.45|13.14|21.1|6470|12000|2|General Electric F404|71|30|KAI_FA-50
mig15|MiG-15|Mikoyan-Gurevich|USSR|fighter|1947|10.08|10.1|20.6|3580|6445|1|Klimov VK-1|27|35|Mikoyan-Gurevich_MiG-15
mig17|MiG-17|Mikoyan-Gurevich|USSR|fighter|1950|9.45|11.36|22.6|3930|7110|1|Klimov VK-1F|34|45|Mikoyan-Gurevich_MiG-17
mig19|MiG-19|Mikoyan-Gurevich|USSR|fighter|1953|9.0|12.54|25.0|5445|9800|2|Tumansky RD-9|31|55|Mikoyan-Gurevich_MiG-19
f8|F-8 Crusader|Vought|USA|fighter|1955|10.72|16.61|34.0|8170|15200|1|Pratt & Whitney J57|76|42|Vought_F-8_Crusader
miragef1|Dassault Mirage F1|Dassault|France|fighter|1966|8.4|15.0|25.0|7400|16200|1|SNECMA Atar|72|50|Dassault_Mirage_F1
viggen|Saab 37 Viggen|Saab|Sweden|fighter|1967|10.6|16.3|46.0|8000|18000|1|Volvo RM8|115|60|Saab_37_Viggen
lavi|IAI Lavi|Israel Aircraft Industries|Israel|fighter|1986|8.88|14.57|33.05|9500|22000|1|Pratt & Whitney F110|105|40|IAI_Lavi
kf21|KAI KF-21 Boramae|Korea Aerospace Industries|South Korea|fighter|2022|11.2|16.9|46.0|12200|25400|2|General Electric F414|98|40|KAI_KF-21_Boramae
su33|Sukhoi Su-33|Sukhoi|Russia|fighter|1987|14.7|21.9|62.0|18400|33000|2|Saturn AL-31|123|32|Sukhoi_Su-33
f15e|F-15E Strike Eagle|Boeing|USA|fighter|1986|13.05|19.43|56.5|14300|36700|2|Pratt & Whitney F100|129|45|McDonnell_Douglas_F-15E_Strike_Eagle
su34|Sukhoi Su-34|Sukhoi|Russia|fighter|1990|14.7|23.3|65.0|22500|45000|2|Saturn AL-31|123|32|Sukhoi_Su-34
mig35|Mikoyan MiG-35|Mikoyan|Russia|fighter|2007|11.99|17.6|38.0|11000|24000|2|Klimov RD-33|91|42|Mikoyan_MiG-35
hunter|Hawker Hunter|Hawker Aircraft|UK|fighter|1951|10.26|13.98|32.5|6400|11150|1|Rolls-Royce Avon|45|0|Hawker_Hunter
lightning|English Electric Lightning|English Electric|UK|fighter|1954|10.5|16.25|35.0|12700|22600|2|Rolls-Royce Avon|73|0|English_Electric_Lightning
draken|Saab 35 Draken|Saab|Sweden|fighter|1955|9.4|15.34|49.2|7420|16000|1|Volvo RM6|56|0|Saab_35_Draken
gnat|Folland Gnat|Folland Aircraft|UK|fighter|1955|6.75|9.04|12.0|2210|4150|1|Bristol Orpheus|21|0|Folland_Gnat
f80|F-80 Shooting Star|Lockheed|USA|fighter|1944|11.85|10.49|22.1|3815|7640|1|Allison J33|27|0|Lockheed_F-80_Shooting_Star
f84|F-84 Thunderjet|Republic Aviation|USA|fighter|1946|11.1|11.6|24.0|4180|8000|1|Allison J35|24|0|Republic_F-84_Thunderjet
mirage5|Dassault Mirage 5|Dassault|France|fighter|1967|8.22|15.03|34.85|7050|13500|1|SNECMA Atar|60|60|Dassault_Mirage_5
su17|Sukhoi Su-17|Sukhoi|USSR|fighter|1966|13.68|19.0|45.0|11200|19500|1|Saturn AL-21|113|0|Sukhoi_Su-17
mig27|Mikoyan MiG-27|Mikoyan|USSR|fighter|1970|13.97|17.08|37.3|11900|20400|1|Khatchaturov R-35|127|0|Mikoyan_MiG-27
jaguar|SEPECAT Jaguar|SEPECAT|UK / France|attack|1968|8.24|15.52|24.0|7000|15700|2|Rolls-Royce Adour|32|40|SEPECAT_Jaguar
a10|A-10 Thunderbolt II|Fairchild Republic|USA|attack|1972|17.53|16.26|47.0|11300|23000|2|General Electric TF34|41|0|Fairchild_Republic_A-10_Thunderbolt_II
a7|A-7 Corsair II|Ling-Temco-Vought|USA|attack|1965|11.8|14.06|34.5|6530|19050|1|Pratt & Whitney TF30|54|0|LTV_A-7_Corsair_II
a4|A-4 Skyhawk|Douglas|USA|attack|1954|8.38|12.22|24.15|4583|11100|1|Pratt & Whitney J52|42|30|Douglas_A-4_Skyhawk
a6|A-6 Intruder|Grumman|USA|attack|1960|16.15|16.69|49.1|12100|27300|2|Pratt & Whitney J52|41|0|Grumman_A-6_Intruder
su25|Sukhoi Su-25|Sukhoi|USSR / Russia|attack|1975|14.36|15.53|33.7|9600|17600|2|Tumansky R-195|45|0|Sukhoi_Su-25
su24|Sukhoi Su-24|Sukhoi|USSR|attack|1967|17.3|22.5|55.0|22300|39700|2|Saturn AL-21|112|0|Sukhoi_Su-24
b52|B-52 Stratofortress|Boeing|USA|bomber|1952|56.4|49.05|361.7|83240|151315|8|Pratt & Whitney TF33|76|35|Boeing_B-52_Stratofortress
b1|B-1 Lancer|Rockwell International|USA|bomber|1974|41.67|44.42|181.2|87090|216365|4|General Electric F101|137|0|Rockwell_B-1_Lancer
b2|B-2 Spirit|Northrop Grumman|USA|bomber|1989|52.4|21.0|478.0|71700|170600|4|General Electric F118|77|0|Northrop_Grumman_B-2_Spirit
tu95|Tupolev Tu-95|Tupolev|USSR / Russia|bomber|1952|50.1|47.5|283.7|90000|188000|4|Kuznetsov NK-12|0|35|Tupolev_Tu-95
tu160|Tupolev Tu-160|Tupolev|USSR / Russia|bomber|1981|55.7|54.1|400.0|110000|275000|4|Kuznetsov NK-32|245|0|Tupolev_Tu-160
tu22m|Tupolev Tu-22M|Tupolev|USSR / Russia|bomber|1969|34.28|42.4|175.8|58000|124000|2|Kuznetsov NK-25|245|0|Tupolev_Tu-22M
vulcan|Avro Vulcan|Avro|UK|bomber|1952|33.83|29.59|184.2|37100|90700|4|Bristol Olympus|49|45|Avro_Vulcan
victor|Handley Page Victor|Handley Page|UK|bomber|1952|36.6|35.0|223.5|40200|100000|4|Armstrong Siddeley Sapphire|36|0|Handley_Page_Victor
b29|B-29 Superfortress|Boeing|USA|bomber|1942|43.05|30.18|161.3|33540|60560|4|Wright R-3350|0|0|Boeing_B-29_Superfortress
b17|B-17 Flying Fortress|Boeing|USA|bomber|1935|31.62|22.66|131.9|16391|29710|4|Wright R-1820|0|0|Boeing_B-17_Flying_Fortress
b47|B-47 Stratojet|Boeing|USA|bomber|1947|35.4|32.5|132.0|45800|100000|6|General Electric J47|30|35|Boeing_B-47_Stratojet
b58|B-58 Hustler|Convair|USA|bomber|1956|17.3|27.1|75.0|25000|78000|4|General Electric J79|69|60|Convair_B-58_Hustler
valiant|Vickers Valiant|Vickers|UK|bomber|1951|34.85|33.0|200.0|39000|93000|4|Rolls-Royce Avon|46|0|Vickers_Valiant
tu16|Tupolev Tu-16|Tupolev|USSR|bomber|1952|32.9|34.8|96.0|37000|79000|2|Mikulin AM-3|0|35|Tupolev_Tu-16
b707|Boeing 707|Boeing|USA|airliner|1954|44.42|46.61|283.4|66000|151000|4|Pratt & Whitney JT3D|80|35|Boeing_707
b727|Boeing 727|Boeing|USA|airliner|1963|32.92|46.69|157.9|51000|95000|3|Pratt & Whitney JT8D|69|32|Boeing_727
b737|Boeing 737|Boeing|USA|airliner|1967|34.3|39.5|124.6|41400|79000|2|CFM International CFM56|107|25|Boeing_737
b747|Boeing 747|Boeing|USA|airliner|1969|64.4|70.6|590.0|185000|375000|4|General Electric CF6|222|37|Boeing_747
b757|Boeing 757|Boeing|USA|airliner|1982|38.05|47.32|181.25|59800|115900|2|Rolls-Royce RB211|173|25|Boeing_757
b767|Boeing 767|Boeing|USA|airliner|1982|47.57|48.51|283.3|86000|179000|2|General Electric CF6|267|31|Boeing_767
b777|Boeing 777|Boeing|USA|airliner|1994|60.4|63.7|427.8|149000|351500|2|General Electric GE90|512|31|Boeing_777
b787|Boeing 787 Dreamliner|Boeing|USA|airliner|2009|60.1|62.8|437.0|130000|254000|2|General Electric GEnx|280|32|Boeing_787_Dreamliner
a300|Airbus A300|Airbus|Europe|airliner|1972|44.84|54.1|260.0|90000|171700|2|General Electric CF6|236|28|Airbus_A300
a310|Airbus A310|Airbus|Europe|airliner|1982|43.9|46.66|219.0|80000|150000|2|General Electric CF6|214|28|Airbus_A310
a320|Airbus A320|Airbus|Europe|airliner|1987|35.8|37.57|122.4|42400|78000|2|CFM International CFM56|120|25|Airbus_A320_family
a321|Airbus A321|Airbus|Europe|airliner|1993|35.8|44.51|128.0|48000|93500|2|CFM International CFM56|140|25|Airbus_A321
a330|Airbus A330|Airbus|Europe|airliner|1992|60.3|63.66|361.6|131500|242000|2|Rolls-Royce Trent 700|320|30|Airbus_A330
a340|Airbus A340|Airbus|Europe|airliner|1991|60.3|67.93|437.0|129000|275000|4|CFM International CFM56|150|30|Airbus_A340
a350|Airbus A350 XWB|Airbus|Europe|airliner|2013|64.75|66.8|439.0|142500|280000|2|Rolls-Royce Trent XWB|374|31|Airbus_A350_XWB
a380|Airbus A380|Airbus|Europe|airliner|2005|79.75|72.72|845.0|277000|575000|4|Rolls-Royce Trent 900|374|34|Airbus_A380
a220|Airbus A220|Bombardier / Airbus|Canada|airliner|2013|35.1|38.7|112.3|36000|71000|2|Pratt & Whitney PW1500G|111|27|Airbus_A220
concorde|Concorde|Aérospatiale / BAC|UK / France|airliner|1969|25.6|61.66|358.0|78700|185000|4|Rolls-Royce Olympus|139|80|Concorde
dc8|Douglas DC-8|Douglas|USA|airliner|1958|43.4|48.04|271.9|70000|162000|4|Pratt & Whitney JT3D|80|33|Douglas_DC-8
dc9|Douglas DC-9|Douglas|USA|airliner|1965|27.5|31.82|92.3|28000|56000|2|Pratt & Whitney JT8D|66|24|McDonnell_Douglas_DC-9
dc10|McDonnell Douglas DC-10|McDonnell Douglas|USA|airliner|1970|50.4|55.5|338.9|121000|259000|3|General Electric CF6|222|25|McDonnell_Douglas_DC-10
md11|McDonnell Douglas MD-11|McDonnell Douglas|USA|airliner|1990|52.0|61.9|338.9|133000|286000|3|General Electric CF6|274|25|McDonnell_Douglas_MD-11
l1011|Lockheed L-1011 TriStar|Lockheed|USA|airliner|1970|47.3|54.2|321.1|116000|231000|3|Rolls-Royce RB211|186|25|Lockheed_L-1011
il62|Ilyushin Il-62|Ilyushin|USSR / Russia|airliner|1963|43.2|46.6|279.5|85500|165000|4|Kuznetsov NK-8|103|32|Ilyushin_Il-62
il86|Ilyushin Il-86|Ilyushin|USSR|airliner|1976|48.4|59.54|320.0|112000|208000|4|Kuznetsov NK-86|127|35|Ilyushin_Il-86
tu134|Tupolev Tu-134|Tupolev|USSR|airliner|1963|29.0|37.1|127.3|49000|94000|2|Soloviev D-30|67|25|Tupolev_Tu-134
tu154|Tupolev Tu-154|Tupolev|USSR|airliner|1968|37.55|47.9|201.5|55500|100000|3|Kuznetsov NK-8|103|25|Tupolev_Tu-154
atr72|ATR 72|ATR|France / Italy|airliner|1988|27.05|27.17|61.0|12800|22800|2|Pratt & Whitney Canada PW127|0|0|ATR_72
tu104|Tupolev Tu-104|Tupolev|USSR|airliner|1955|34.2|38.85|174.5|43600|91000|2|Mikulin AM-3|0|0|Tupolev_Tu-104
il18|Ilyushin Il-18|Ilyushin|USSR|airliner|1957|37.4|35.9|130.0|35000|64000|4|Ivchenko AI-20|0|0|Ilyushin_Il-18
dash8|de Havilland Canada Dash 8|de Havilland Canada|Canada|airliner|1983|28.4|32.8|61.9|17000|33000|2|Pratt & Whitney Canada PW150|0|0|de_Havilland_Canada_Dash_8
emb190|Embraer E190|Embraer|Brazil|airliner|2002|28.7|36.2|92.5|28400|51800|2|General Electric CF34|89|0|Embraer_E-Jet
c130|C-130 Hercules|Lockheed|USA|transport|1954|40.4|29.8|162.1|34400|70300|4|Rolls-Royce AE 2100|0|0|Lockheed_C-130_Hercules
c17|C-17 Globemaster III|Boeing|USA|transport|1991|51.75|53.04|353.0|122000|265000|4|Pratt & Whitney F117|180|25|Boeing_C-17_Globemaster_III
c5|C-5 Galaxy|Lockheed|USA|transport|1968|67.6|75.3|576.0|170000|381000|4|General Electric TF39|191|25|Lockheed_C-5_Galaxy
a400m|Airbus A400M Atlas|Airbus Military|Europe|transport|2009|42.4|45.1|225.0|76000|141000|4|Europrop TP400|0|0|Airbus_A400M_Atlas
il76|Ilyushin Il-76|Ilyushin|USSR / Russia|transport|1971|50.5|46.59|300.0|102000|195000|4|Aviadvigatel PS-90|156|25|Ilyushin_Il-76
an124|Antonov An-124 Ruslan|Antonov|USSR / Ukraine|transport|1982|73.3|69.0|628.0|175000|402000|4|Lotarev D-18|229|35|Antonov_An-124
an225|Antonov An-225 Mriya|Antonov|USSR / Ukraine|transport|1988|88.4|84.0|905.0|285000|640000|6|Lotarev D-18|229|0|Antonov_An-225_Mriya
c295|Airbus C-295|Airbus Military|Spain|transport|1997|25.81|24.5|59.0|11000|23200|2|Pratt & Whitney Canada PW127|0|0|CASA_C-295
twinotter|DHC-6 Twin Otter|de Havilland Canada|Canada|transport|1965|19.8|15.77|39.0|3400|5600|2|Pratt & Whitney Canada PT6A|0|0|de_Havilland_Canada_DHC-6_Twin_Otter
c47|C-47 Skytrain|Douglas|USA|transport|1935|29.0|19.7|91.7|8100|14000|2|Pratt & Whitney R-1830|0|0|Douglas_C-47_Skytrain
an2|Antonov An-2|Antonov|USSR|transport|1947|18.2|12.4|28.0|3300|5500|1|Shvetsov ASh-62|0|0|Antonov_An-2
c27j|C-27J Spartan|Alenia Aeronautica|Italy|transport|1999|28.7|22.7|82.0|17000|32500|2|Rolls-Royce AE 2100|0|0|Alenia_C-27J_Spartan
c390|C-390 Millennium|Embraer|Brazil|transport|2015|35.05|33.75|119.0|34500|74000|2|IAE V2500|112|0|Embraer_C-390_Millennium
an70|Antonov An-70|Antonov|Ukraine|transport|1994|44.06|40.7|150.0|66000|135000|4|Progress D-27|0|0|Antonov_An-70
t38|T-38 Talon|Northrop|USA|trainer|1959|7.7|14.14|15.92|3450|5900|2|General Electric J85|17|0|Northrop_T-38_Talon
t37|T-37 Tweet|Cessna|USA|trainer|1954|10.14|8.99|20.9|1880|3670|2|Continental J69|0|0|Cessna_T-37_Tweet
t6|T-6 Texan II|Beechcraft|USA|trainer|1998|10.2|10.16|16.5|2350|4500|1|Pratt & Whitney Canada PT6A|0|0|Beechcraft_T-6_Texan_II
t45|T-45 Goshawk|McDonnell Douglas / BAE|USA|trainer|1988|9.4|11.9|16.5|4300|6400|1|Rolls-Royce Adour|26|0|McDonnell_Douglas_T-45_Goshawk
l39|L-39 Albatros|Aero Vodochody|Czechoslovakia|trainer|1968|9.46|12.13|18.8|3440|5700|1|Ivchenko AI-25TL|17|0|Aero_L-39_Albatros
l29|L-29 Delfín|Aero Vodochody|Czechoslovakia|trainer|1959|10.55|10.81|19.9|2880|5400|1|Motorlet M-701|0|0|Aero_L-29_Delfin
pc21|PC-21|Pilatus|Switzerland|trainer|2002|9.51|9.52|15.0|2330|4350|1|Pratt & Whitney Canada PT6A|0|0|Pilatus_PC-21
pc7|PC-7|Pilatus|Switzerland|trainer|1966|9.5|9.23|16.0|1890|3000|1|Pratt & Whitney Canada PT6A|0|0|Pilatus_PC-7
g120tp|G 120TP|Grob Aircraft|Germany|trainer|2010|10.0|8.4|13.5|950|1500|1|Rolls-Royce M250|0|0|Grob_G_120
emb312|EMB 312 Tucano|Embraer|Brazil|trainer|1980|11.14|9.86|19.4|1810|3175|1|Pratt & Whitney Canada PT6A|0|0|Embraer_EMB_312
yak130|Yakovlev Yak-130|Yakovlev|Russia|trainer|1996|9.72|10.83|23.5|4900|10000|2|Ivchenko-Progress AI-222|25|0|Yakovlev_Yak-130
m346|Leonardo M-346|Leonardo|Italy|trainer|2004|9.72|11.49|23.5|4600|10000|2|General Electric F124|27|0|Leonardo_M-346
t50|T-50 Golden Eagle|Korea Aerospace Industries|South Korea|trainer|2002|9.45|13.14|21.1|6370|12000|2|General Electric F404|71|30|KAI_T-50_Golden_Eagle
mb326|Aermacchi MB-326|Aermacchi|Italy|trainer|1957|10.85|10.8|17.8|3300|4600|1|Bristol Orpheus|0|0|Aermacchi_MB-326
jetprovost|BAC Jet Provost|Hunting Percival|UK|trainer|1954|10.7|9.9|15.0|2200|3200|1|Armstrong Siddeley Viper|0|0|BAC_Jet_Provost
t28|T-28 Trojan|North American Aviation|USA|trainer|1949|13.0|10.06|21.9|2900|4300|1|Wright R-1820|0|0|North_American_T-28_Trojan
t34|T-34 Mentor|Beechcraft|USA|trainer|1948|10.0|7.9|14.0|970|1500|1|Continental O-470|0|0|Beechcraft_T-34_Mentor
yak52|Yakovlev Yak-52|Yakovlev|USSR|trainer|1976|9.3|7.75|15.0|1015|1300|1|Vedeneyev M14P|0|0|Yakovlev_Yak-52
c172|Cessna 172 Skyhawk|Cessna|USA|ga|1955|11.0|8.28|16.2|767|1111|1|Lycoming O-320|0|0|Cessna_172
c182|Cessna 182 Skylane|Cessna|USA|ga|1956|11.02|8.84|16.2|884|1400|1|Lycoming O-540|0|0|Cessna_182
c206|Cessna 206 Stationair|Cessna|USA|ga|1962|10.97|9.3|16.2|932|1633|1|Lycoming IO-540|0|0|Cessna_206
c208|Cessna 208 Caravan|Cessna|USA|ga|1982|15.87|12.67|25.96|1930|3629|1|Pratt & Whitney Canada PT6A|0|0|Cessna_208_Caravan
c152|Cessna 152|Cessna|USA|ga|1977|9.97|7.34|14.6|500|757|1|Lycoming O-235|0|0|Cessna_152
pa28|Piper PA-28 Cherokee|Piper Aircraft|USA|ga|1960|9.17|7.16|15.5|670|1157|1|Lycoming O-540|0|0|Piper_PA-28_Cherokee
pa31|Piper PA-31 Navajo|Piper Aircraft|USA|ga|1964|12.4|10.4|19.4|1800|2900|2|Lycoming TIO-540|0|0|Piper_PA-31
pa46|Piper PA-46 Malibu|Piper Aircraft|USA|ga|1979|13.1|9.4|18.5|1950|2900|1|Lycoming TIO-540|0|0|Piper_PA-46
pa44|Piper PA-44 Seminole|Piper Aircraft|USA|ga|1978|11.77|9.25|17.1|1110|1750|2|Lycoming O-360|0|0|Piper_PA-44_Seminole
sr20|Cirrus SR20|Cirrus Aircraft|USA|ga|1995|11.4|7.9|13.5|850|1360|1|Continental IO-550|0|0|Cirrus_SR20
sr22|Cirrus SR22|Cirrus Aircraft|USA|ga|2000|11.4|7.9|13.5|1000|1544|1|Continental IO-550|0|0|Cirrus_SR22
da20|Diamond DA20 Katana|Diamond Aircraft|Austria / Canada|ga|1994|10.9|7.16|11.6|490|800|1|Rotax 912|0|0|Diamond_DA20
da40|Diamond DA40 Star|Diamond Aircraft|Austria|ga|1997|11.94|8.06|13.5|790|1150|1|Lycoming IO-360|0|0|Diamond_DA40
da42|Diamond DA42 Twin Star|Diamond Aircraft|Austria|ga|2004|13.42|8.56|16.0|1250|1900|2|Continental IO-360|0|0|Diamond_DA42
mooney|Mooney M20|Mooney International|USA|ga|1953|11.0|8.15|16.2|850|1520|1|Lycoming IO-360|0|0|Mooney_M20
bonanza|Beechcraft Bonanza|Beechcraft|USA|ga|1947|10.0|8.13|16.8|950|1700|1|Continental IO-550|0|0|Beechcraft_Bonanza
kingair|Beechcraft King Air|Beechcraft|USA|ga|1964|15.32|12.8|27.0|3200|5750|2|Pratt & Whitney Canada PT6A|0|0|Beechcraft_King_Air
p180|Piaggio P.180 Avanti|Piaggio Aerospace|Italy|ga|1986|14.0|14.4|16.0|3050|5230|2|Pratt & Whitney Canada PT6A|0|0|Piaggio_P.180
u2|U-2 Spyplane|Lockheed|USA|recon|1955|31.39|19.13|92.9|6800|18200|1|Pratt & Whitney J75|76|0|Lockheed_U-2
sr71|SR-71 Blackbird|Lockheed|USA|recon|1964|16.94|32.74|167.0|27000|63500|2|Pratt & Whitney J58|151|60|Lockheed_SR-71_Blackbird
p3|P-3 Orion|Lockheed|USA|recon|1958|30.37|35.61|120.6|27800|64400|4|Rolls-Royce AE 2100|0|0|Lockheed_P-3_Orion
p8|P-8 Poseidon|Boeing|USA|recon|2009|37.64|39.47|185.0|62000|189000|2|CFM International CFM56|120|25|Boeing_P-8_Poseidon
e3|E-3 Sentry|Boeing|USA|recon|1972|44.42|46.61|283.4|86000|147000|4|Pratt & Whitney TF33|76|35|Boeing_E-3_Sentry
e2|E-2 Hawkeye|Grumman|USA|recon|1960|24.56|17.55|65.0|18000|27000|2|Rolls-Royce AE 2100|0|0|Grumman_E-2_Hawkeye
rc135|RC-135|Boeing|USA|recon|1964|44.42|46.61|283.4|90000|160000|4|Pratt & Whitney TF33|76|35|Boeing_RC-135
e7|E-7 Wedgetail|Boeing|USA|recon|2002|35.8|42.2|124.6|48000|103000|2|CFM International CFM56|107|25|Boeing_E-7_Wedgetail
harrier|Hawker Siddeley Harrier|Hawker Siddeley|UK|vtol|1967|7.7|14.2|18.7|6400|11400|1|Rolls-Royce Pegasus|0|0|Hawker_Siddeley_Harrier
av8b|AV-8B Harrier II|McDonnell Douglas / BAE|USA|vtol|1981|9.25|14.12|21.5|6340|14100|1|Rolls-Royce Pegasus|0|0|McDonnell_Douglas_AV-8B_Harrier_II
yak38|Yakovlev Yak-38|Yakovlev|USSR|vtol|1971|7.32|15.5|17.5|7400|11300|3|Tumansky R-27|0|0|Yakovlev_Yak-38
yak141|Yakovlev Yak-141|Yakovlev|USSR|vtol|1987|8.1|18.3|21.5|11700|19500|3|Soyuz R-79V-300|108|0|Yakovlev_Yak-141
v22|V-22 Osprey|Bell Boeing|USA|vtol|1989|25.55|17.5|28.0|15000|27400|2|Rolls-Royce AE 1107C|0|0|Bell_Boeing_V-22_Osprey
spitfire|Supermarine Spitfire|Supermarine|UK|fighter|1936|11.23|9.12|22.5|2300|3100|1|Rolls-Royce Merlin|0|0|Supermarine_Spitfire
hurricane|Hawker Hurricane|Hawker Aircraft|UK|fighter|1935|12.19|9.6|23.9|2900|3800|1|Rolls-Royce Merlin|0|0|Hawker_Hurricane
p51|North American P-51 Mustang|North American Aviation|USA|fighter|1940|11.28|9.83|21.7|3460|5500|1|Rolls-Royce Merlin|0|0|North_American_P-51_Mustang
p47|Republic P-47 Thunderbolt|Republic Aviation|USA|fighter|1941|12.43|11.0|27.9|4500|7900|1|Pratt & Whitney R-2800|0|0|Republic_P-47_Thunderbolt
p40|Curtiss P-40 Warhawk|Curtiss-Wright|USA|fighter|1938|11.38|9.68|21.9|2900|4000|1|Allison V-1710|0|0|Curtiss_P-40_Warhawk
bf109|Messerschmitt Bf 109|Messerschmitt|Germany|fighter|1935|9.87|8.94|16.05|2250|3400|1|Daimler-Benz DB 605|0|0|Messerschmitt_Bf_109
fw190|Focke-Wulf Fw 190|Focke-Wulf|Germany|fighter|1939|10.5|8.8|18.3|3200|4900|1|BMW 801|0|0|Focke-Wulf_Fw_190
yak9|Yakovlev Yak-9|Yakovlev|USSR|fighter|1942|9.8|8.55|17.15|2350|3200|1|Klimov VK-105|0|0|Yakovlev_Yak-9
la5|Lavochkin La-5|Lavochkin|USSR|fighter|1942|9.8|8.67|17.5|3290|4400|1|Shvetsov ASh-82|0|0|Lavochkin_La-5
la7|Lavochkin La-7|Lavochkin|USSR|fighter|1944|9.8|8.67|17.6|3180|4400|1|Shvetsov ASh-82|0|0|Lavochkin_La-7
a6m|Mitsubishi A6M Zero|Mitsubishi|Japan|fighter|1939|12.0|9.06|22.44|1680|2700|1|Nakajima Sakae|0|0|Mitsubishi_A6M_Zero
ki84|Nakajima Ki-84|Nakajima|Japan|fighter|1943|11.24|9.92|19.4|2670|3890|1|Nakajima Homare|0|0|Nakajima_Ki-84
ki61|Kawasaki Ki-61|Kawasaki|Japan|fighter|1941|12.0|8.94|20.0|2630|3500|1|Kawasaki Ha-40|0|0|Kawasaki_Ki-61
mosquito|de Havilland Mosquito|de Havilland|UK|fighter|1940|16.51|12.43|40.2|6400|10000|2|Rolls-Royce Merlin|0|0|de_Havilland_Mosquito
tempest|Hawker Tempest|Hawker Aircraft|UK|fighter|1942|12.5|10.26|24.6|4190|6200|1|Napier Sabre|0|0|Hawker_Tempest
p43|Republic P-43 Lancer|Republic Aviation|USA|fighter|1940|10.97|8.69|16.6|2700|3800|1|Pratt & Whitney R-1830|0|0|Republic_P-43_Lancer
p36|Curtiss P-36 Hawk|Curtiss-Wright|USA|fighter|1935|11.28|8.79|21.9|2070|3000|1|Pratt & Whitney R-1535|0|0|Curtiss_P-36_Hawk
bv155|Blohm & Voss BV 155|Blohm & Voss|Germany|fighter|1944|20.5|12.0|38.0|5200|7000|1|Daimler-Benz DB 603|0|0|Blohm_%26_Voss_BV_155
he162|Heinkel He 162|Heinkel|Germany|fighter|1944|7.2|9.05|11.1|1750|2800|1|BMW 003|9|0|Heinkel_He_162
me262|Messerschmitt Me 262|Messerschmitt|Germany|fighter|1942|12.6|10.6|21.7|4400|6400|2|Junkers Jumo 004|8.8|0|Messerschmitt_Me_262
meteor|Gloster Meteor|Gloster Aircraft|UK|fighter|1943|13.1|12.6|31.2|4800|7100|2|Rolls-Royce Welland|7.1|0|Gloster_Meteor
vampire|de Havilland Vampire|de Havilland|UK|fighter|1943|12.2|9.37|24.3|3300|5600|1|de Havilland Goblin|13.5|0|de_Havilland_Vampire
swift|Supermarine Swift|Supermarine|UK|fighter|1948|9.86|11.86|19.3|5210|7800|1|Rolls-Royce Avon|42|0|Supermarine_Swift
mystere|Dassault Mystère|Dassault|France|fighter|1951|11.5|12.9|30.3|5250|8500|1|SNECMA Atar|47|0|Dassault_Myst%C3%A8re
mirage1|Dassault Mirage I|Dassault|France|fighter|1954|7.3|9.0|17.0|1800|3500|1|SNECMA Atar|37|60|Dassault_Mirage_I
mirage2|Dassault Mirage II|Dassault|France|fighter|1955|8.7|11.0|22.0|3000|6000|1|SNECMA Atar|47|60|Dassault_Mirage_II
saab21|Saab 21|Saab|Sweden|fighter|1943|11.4|10.45|22.2|2500|3800|1|Pratt & Whitney R-1830|0|0|Saab_21
cf100|Avro Canada CF-100 Canuck|Avro Canada|Canada|fighter|1950|17.4|16.5|54.9|10500|16000|2|Avro Orenda|33|0|Avro_Canada_CF-100
f101|McDonnell F-101 Voodoo|McDonnell|USA|fighter|1954|12.09|20.55|34.1|13100|24000|2|Pratt & Whitney J57|68|35|McDonnell_F-101_Voodoo
f102|Convair F-102 Delta Dagger|Convair|USA|fighter|1953|11.61|20.83|61.5|8900|14000|1|Pratt & Whitney J57|71|60|Convair_F-102_Delta_Dagger
f106|Convair F-106 Delta Dart|Convair|USA|fighter|1956|11.67|21.15|61.5|10800|16000|1|Pratt & Whitney J75|109|60|Convair_F-106_Delta_Dart
su7|Sukhoi Su-7|Sukhoi|USSR|fighter|1955|9.3|17.0|27.6|8300|15200|1|Saturn AL-7|94|0|Sukhoi_Su-7
su9|Sukhoi Su-9|Sukhoi|USSR|fighter|1956|10.5|17.4|34.0|10000|16800|1|Saturn AL-7|94|53|Sukhoi_Su-9
su11|Sukhoi Su-11|Sukhoi|USSR|fighter|1958|10.5|17.4|34.0|10900|18000|1|Saturn AL-7|94|53|Sukhoi_Su-11
su15|Sukhoi Su-15|Sukhoi|USSR|fighter|1962|10.5|19.0|36.5|12000|21000|2|Tumansky R-98|71|53|Sukhoi_Su-15
su20|Sukhoi Su-20|Sukhoi|USSR|fighter|1972|13.68|19.0|45.0|11200|19500|1|Saturn AL-21|113|0|Sukhoi_Su-20
mig25|Mikoyan-Gurevich MiG-25|Mikoyan-Gurevich|USSR|fighter|1964|14.0|23.8|61.4|20000|41000|2|Tumansky R-15|112|0|Mikoyan-Gurevich_MiG-25
yak25|Yakovlev Yak-25|Yakovlev|USSR|fighter|1952|11.0|15.4|28.0|6600|11000|2|Mikulin AM-5|20|0|Yakovlev_Yak-25
yak28|Yakovlev Yak-28|Yakovlev|USSR|fighter|1958|12.5|20.4|34.6|10000|16000|2|Tumansky R-11|57|45|Yakovlev_Yak-28
f9|Grumman F-9 Cougar|Grumman|USA|fighter|1951|10.5|13.8|30.0|6800|11000|1|Pratt & Whitney J48|33|0|Grumman_F-9_Cougar
f10|Douglas F3D Skynight|Douglas|USA|fighter|1948|13.1|13.8|42.0|8800|12500|2|Westinghouse J34|15|0|Douglas_F3D_Skynight
f11|Grumman F11F Tiger|Grumman|USA|fighter|1954|10.5|14.3|22.5|6150|9500|1|Wright J65|34|0|Grumman_F11F_Tiger
mig29k|Mikoyan MiG-29K|Mikoyan|Russia|fighter|1988|11.99|17.3|38.0|11000|22000|2|Klimov RD-33|91|42|Mikoyan_MiG-29K
saab32|Saab 32 Lansen|Saab|Sweden|fighter|1952|13.0|14.94|37.0|8100|13000|1|Rolls-Royce Avon|45|0|Saab_32_Lansen
a1|Douglas A-1 Skyraider|Douglas|USA|attack|1945|15.24|11.84|37.2|5900|10000|1|Wright R-3350|0|0|Douglas_A-1_Skyraider
a3|Douglas A-3 Skywarrior|Douglas|USA|attack|1952|22.1|23.27|75.5|18000|37000|2|Pratt & Whitney J57|46|0|Douglas_A-3_Skywarrior
a5|North American A-5 Vigilante|North American Aviation|USA|attack|1958|16.15|23.11|65.0|15000|28000|2|General Electric J79|74|0|North_American_A-5_Vigilante
su39|Sukhoi Su-39|Sukhoi|Russia|attack|1991|14.36|15.53|33.7|9600|17500|2|Tumansky R-195|45|0|Sukhoi_Su-39
su28|Sukhoi Su-28|Sukhoi|USSR|attack|1990|14.36|15.53|33.7|9600|17500|2|Tumansky R-195|45|0|Sukhoi_Su-28
amx|AMX International AMX|AMX International|Italy / Brazil|attack|1984|8.87|13.23|21.0|6700|13000|1|Rolls-Royce Spey|49|0|AMX_International_AMX
alpha|Dassault/Dornier Alpha Jet|Dassault / Dornier|France / Germany|attack|1973|9.11|13.23|17.5|4100|8000|2|SNECMA Larzac|27|0|Dassault/Dornier_Alpha_Jet
hawk|BAE Systems Hawk|BAE Systems|UK|attack|1974|9.94|11.85|16.7|4500|9100|1|Rolls-Royce Adour|29|0|BAE_Systems_Hawk
mb339|Aermacchi MB-339|Aermacchi|Italy|attack|1976|10.86|11.22|19.3|3725|6350|1|Rolls-Royce Viper|17.6|0|Aermacchi_MB-339
soko|Soko J-22 Orao|Soko|Yugoslavia|attack|1972|9.3|13.0|26.0|5500|10500|2|Rolls-Royce Viper|17.6|0|Soko_J-22_Orao
iar|IAR-93 Vultur|IAR|Romania|attack|1974|9.3|13.0|26.0|5500|10400|2|Rolls-Royce Viper|17.6|0|IAR-93
b24|Consolidated B-24 Liberator|Consolidated Aircraft|USA|bomber|1939|33.5|20.6|97.4|16500|29000|4|Pratt & Whitney R-1830|0|0|Consolidated_B-24_Liberator
b25|North American B-25 Mitchell|North American Aviation|USA|bomber|1940|20.6|16.13|43.5|7600|12000|2|Wright R-2600|0|0|North_American_B-25_Mitchell
b26|Martin B-26 Marauder|Martin|USA|bomber|1940|19.8|17.0|45.3|8300|12500|2|Pratt & Whitney R-2800|0|0|Martin_B-26_Marauder
lancaster|Avro Lancaster|Avro|UK|bomber|1941|31.09|21.11|120.0|17500|29000|4|Rolls-Royce Merlin|0|0|Avro_Lancaster
halifax|Handley Page Halifax|Handley Page|UK|bomber|1940|31.75|21.74|110.0|17500|29000|4|Rolls-Royce Merlin|0|0|Handley_Page_Halifax
stirling|Short Stirling|Short Brothers|UK|bomber|1939|30.2|21.5|134.0|19500|31000|4|Bristol Hercules|0|0|Short_Stirling
he111|Heinkel He 111|Heinkel|Germany|bomber|1935|22.6|16.4|87.5|7700|14000|2|Junkers Jumo 211|0|0|Heinkel_He_111
ju88|Junkers Ju 88|Junkers|Germany|bomber|1936|20.0|14.4|38.6|8000|14000|2|Junkers Jumo 213|0|0|Junkers_Ju_88
do217|Dornier Do 217|Dornier|Germany|bomber|1938|19.0|18.2|56.0|10000|16500|2|Daimler-Benz DB 603|0|0|Dornier_Do_217
ju87|Junkers Ju 87 Stuka|Junkers|Germany|bomber|1935|13.8|11.0|31.9|3900|6600|1|Junkers Jumo 211|0|0|Junkers_Ju_87
g4m|Mitsubishi G4M|Mitsubishi|Japan|bomber|1939|24.9|19.5|78.0|9800|16000|2|Mitsubishi Kasei|0|0|Mitsubishi_G4M
ki48|Kawasaki Ki-48|Kawasaki|Japan|bomber|1939|17.5|13.5|40.0|4800|8000|2|Nakajima Sakae|0|0|Kawasaki_Ki-48
b45|Douglas B-45 Tornado|Douglas|USA|bomber|1947|27.0|22.7|96.4|12000|24000|4|General Electric J47|24|0|Douglas_B-45_Tornado
b66|Douglas B-66 Destroyer|Douglas|USA|bomber|1954|22.1|22.9|64.6|17000|33000|2|Allison J71|45|0|Douglas_B-66_Destroyer
b36|Convair B-36 Peacemaker|Convair|USA|bomber|1946|70.1|49.4|443.5|75000|162000|6|Pratt & Whitney R-4360|0|0|Convair_B-36
tu4|Tupolev Tu-4|Tupolev|USSR|bomber|1947|43.1|30.2|161.3|35000|66000|4|Shvetsov ASh-73|0|0|Tupolev_Tu-4
tu22|Tupolev Tu-22|Tupolev|USSR|bomber|1959|23.2|41.0|89.0|34000|92000|2|Kuznetsov NK-22|138|0|Tupolev_Tu-22
b720|Boeing 720|Boeing|USA|airliner|1959|39.3|42.4|237.0|46000|106000|4|Pratt & Whitney JT3D|80|35|Boeing_720
b737100|Boeing 737-100|Boeing|USA|airliner|1967|28.4|28.7|91.0|28000|50000|2|Pratt & Whitney JT8D|69|32|Boeing_737-100
b7478|Boeing 747-8|Boeing|USA|airliner|2010|68.4|76.3|658.0|220000|442000|4|General Electric GEnx|296|37|Boeing_747-8
b777300|Boeing 777-300ER|Boeing|USA|airliner|2004|64.8|73.9|436.4|167000|351500|2|General Electric GE90|512|31|Boeing_777-300ER
b78710|Boeing 787-10|Boeing|USA|airliner|2017|60.1|68.3|437.0|150000|254000|2|General Electric GEnx|330|32|Boeing_787-10
dc6|Douglas DC-6|Douglas|USA|airliner|1946|35.4|30.7|140.0|25000|46000|4|Pratt & Whitney R-2800|0|0|Douglas_DC-6
dc7|Douglas DC-7|Douglas|USA|airliner|1953|38.9|33.2|157.0|29000|58000|4|Wright R-3350|0|0|Douglas_DC-7
convair880|Convair 880|Convair|USA|airliner|1959|36.7|39.4|116.0|43000|88000|4|General Electric CJ805|56|0|Convair_880
convair990|Convair 990|Convair|USA|airliner|1961|36.7|42.4|116.0|49000|101000|4|General Electric CJ805|70|0|Convair_990
visc|Vickers Viscount|Vickers|UK|airliner|1948|28.6|24.9|89.0|17000|30600|4|Rolls-Royce Dart|0|0|Vickers_Viscount
trident|Hawker Siddeley Trident|Hawker Siddeley|UK|airliner|1962|29.9|40.0|135.0|33000|65000|3|Rolls-Royce Spey|53|0|Hawker_Siddeley_Trident
oneeleven|BAC One-Eleven|BAC|UK|airliner|1963|28.5|32.6|105.0|24500|47500|2|Rolls-Royce Spey|56|0|BAC_One-Eleven
caravelle|Sud Aviation Caravelle|Sud Aviation|France|airliner|1955|34.3|36.2|146.5|31000|56000|2|Rolls-Royce Avon|56|0|Sud_Aviation_Caravelle
tu124|Tupolev Tu-124|Tupolev|USSR|airliner|1960|25.6|31.0|61.0|23000|37500|2|Soloviev D-20|59|0|Tupolev_Tu-124
tu204|Tupolev Tu-204|Tupolev|Russia|airliner|1989|41.8|46.0|182.0|58500|110000|2|Aviadvigatel PS-90|157|0|Tupolev_Tu-204
tu214|Tupolev Tu-214|Tupolev|Russia|airliner|1996|41.8|46.0|182.0|58500|111000|2|Aviadvigatel PS-90|157|0|Tupolev_Tu-214
il114|Ilyushin Il-114|Ilyushin|Russia|airliner|1990|30.0|26.9|81.0|13000|23600|2|Ivchenko-Progress TV7-117|0|0|Ilyushin_Il-114
an10|Antonov An-10|Antonov|USSR|airliner|1957|38.0|34.4|121.0|27000|55000|4|Ivchenko AI-20|0|0|Antonov_An-10
an24|Antonov An-24|Antonov|USSR|airliner|1959|29.3|23.5|74.98|13300|21600|2|Ivchenko AI-24|0|0|Antonov_An-24
e170|Embraer E170|Embraer|Brazil|airliner|2001|26.0|27.2|72.0|21400|37200|2|General Electric CF34|62|0|Embraer_E170
e175|Embraer E175|Embraer|Brazil|airliner|2003|28.7|31.7|82.0|24400|44000|2|General Electric CF34|71|0|Embraer_E175
e195|Embraer E195|Embraer|Brazil|airliner|2004|28.7|38.7|92.5|31000|52200|2|General Electric CF34|89|0|Embraer_E195
crj200|Bombardier CRJ200|Bombardier|Canada|airliner|1991|21.2|26.8|48.4|13500|24000|2|General Electric CF34|41|0|Bombardier_CRJ200
crj900|Bombardier CRJ900|Bombardier|Canada|airliner|2001|24.9|36.4|70.0|21500|36500|2|General Electric CF34|65|0|Bombardier_CRJ900
atr42|ATR 42|ATR|France / Italy|airliner|1984|24.57|22.67|50.3|10200|16700|2|Pratt & Whitney Canada PW127|0|0|ATR_42
q100|de Havilland Canada Dash 8 Q100|de Havilland Canada|Canada|airliner|1983|25.9|22.25|56.0|11200|15600|2|Pratt & Whitney Canada PW120|0|0|de_Havilland_Canada_Dash_8
q400|Bombardier Dash 8 Q400|Bombardier|Canada|airliner|1998|28.4|32.8|61.9|17500|29300|2|Pratt & Whitney Canada PW150A|0|0|Bombardier_Dash_8_Q400
f50|Fokker 50|Fokker|Netherlands|airliner|1985|29.0|25.25|70.0|12500|20700|2|Pratt & Whitney Canada PW125B|0|0|Fokker_50
fokker100|Fokker 100|Fokker|Netherlands|airliner|1986|28.08|35.53|93.5|24500|44500|2|Rolls-Royce Tay|69|0|Fokker_100
l188|Lockheed L-188 Electra|Lockheed|USA|airliner|1957|30.18|32.82|130.0|26000|52000|4|Allison T56|0|0|Lockheed_L-188_Electra
il96|Ilyushin Il-96|Ilyushin|Russia|airliner|1988|60.3|64.7|392.0|120000|240000|4|Aviadvigatel PS-90|157|30|Ilyushin_Il-96
c119|Fairchild C-119 Flying Boxcar|Fairchild|USA|transport|1947|33.3|23.7|125.0|14000|29000|2|Wright R-3350|0|0|Fairchild_C-119_Flying_Boxcar
c123|Fairchild C-123 Provider|Fairchild|USA|transport|1949|33.5|22.7|112.0|12500|22000|2|Pratt & Whitney R-2800|0|0|Fairchild_C-123_Provider
c133|Douglas C-133 Cargomaster|Douglas|USA|transport|1956|54.9|48.0|265.0|54000|126000|4|Pratt & Whitney T34|0|0|Douglas_C-133_Cargomaster
c141|Lockheed C-141 Starlifter|Lockheed|USA|transport|1963|48.7|51.3|299.0|67000|147000|4|Pratt & Whitney TF33|94|25|Lockheed_C-141_Starlifter
c130j|Lockheed Martin C-130J Super Hercules|Lockheed Martin|USA|transport|1996|40.4|29.8|162.1|38000|74000|4|Rolls-Royce AE 2100D3|0|0|Lockheed_Martin_C-130J_Super_Hercules
c212|CASA C-212 Aviocar|CASA|Spain|transport|1971|19.0|15.16|41.0|4400|8100|2|Garrett TPE331|0|0|CASA_C-212
an26|Antonov An-26|Antonov|USSR|transport|1969|29.3|23.8|74.98|15000|24000|2|Ivchenko AI-24|0|0|Antonov_An-26
an32|Antonov An-32|Antonov|USSR / Ukraine|transport|1976|29.3|23.8|74.98|16800|27000|2|Ivchenko AI-20|0|0|Antonov_An-32
an74|Antonov An-74|Antonov|Ukraine|transport|1983|31.9|23.2|98.6|16500|29000|2|Lotarev D-36|64|0|Antonov_An-74
il112|Ilyushin Il-112|Ilyushin|Russia|transport|2019|23.14|20.3|43.2|12000|21000|2|Klimov TV7-117|0|0|Ilyushin_Il-112
kc130|Lockheed KC-130 Hercules|Lockheed|USA|transport|1958|40.4|29.8|162.1|36000|70000|4|Rolls-Royce AE 2100|0|0|Lockheed_KC-130_Hercules
kc135|Boeing KC-135 Stratotanker|Boeing|USA|transport|1956|39.9|41.5|226.0|49000|147000|4|Pratt & Whitney TF33|80|35|Boeing_KC-135_Stratotanker
kc10|McDonnell Douglas KC-10 Extender|McDonnell Douglas|USA|transport|1980|50.4|55.5|338.9|109000|267000|3|General Electric CF6|238|25|McDonnell_Douglas_KC-10_Extender
vc25|Boeing VC-25|Boeing|USA|transport|1987|59.6|70.7|590.0|185000|375000|4|General Electric CF6|222|37|Boeing_VC-25
an12|Antonov An-12|Antonov|USSR|transport|1957|38.0|24.4|121.0|28000|61000|4|Ivchenko AI-20|0|0|Antonov_An-12
t41|Cessna T-41 Mescalero|Cessna|USA|trainer|1964|10.97|8.36|16.2|700|1100|1|Continental O-300|0|0|Cessna_T-41_Mescalero
t42|Beechcraft T-42 Cochise|Beechcraft|USA|trainer|1965|13.4|10.4|20.9|2200|3400|2|Continental IO-470|0|0|Beechcraft_T-42_Cochise
t43|Boeing T-43 Bobcat|Boeing|USA|trainer|1973|34.3|39.5|124.6|41000|79000|2|Pratt & Whitney JT8D|69|25|Boeing_T-43
pc6|Pilatus PC-6 Porter|Pilatus|Switzerland|trainer|1959|17.6|11.0|30.0|1200|2800|1|Pratt & Whitney Canada PT6A|0|0|Pilatus_PC-6
pc9|Pilatus PC-9|Pilatus|Switzerland|trainer|1984|10.1|9.1|16.0|1725|3200|1|Pratt & Whitney Canada PT6A|0|0|Pilatus_PC-9
g115|Grob G 115|Grob Aircraft|Germany|trainer|1985|10.0|7.8|13.8|720|1100|1|Lycoming IO-360|0|0|Grob_G_115
emb314|Embraer EMB 314 Super Tucano|Embraer|Brazil|trainer|2003|11.14|9.99|19.4|2420|4330|1|Pratt & Whitney Canada PT6A|0|0|Embraer_EMB_314
yak152|Yakovlev Yak-152|Yakovlev|Russia|trainer|2016|10.0|7.5|14.0|1320|1900|1|Vedeneyev M14P|0|0|Yakovlev_Yak-152
l159|Aero L-159 Alca|Aero Vodochody|Czech Republic|trainer|1997|9.54|12.72|18.8|4400|8000|1|Honeywell F124|28|0|Aero_L-159_Alca
ct4|CT-4 Airtrainer|Pacific Aerospace|Australia|trainer|1972|7.92|7.45|10.0|770|1160|1|Lycoming IO-360|0|0|CT-4_Airtrainer
c150|Cessna 150|Cessna|USA|ga|1957|9.96|7.27|14.8|454|726|1|Continental O-200|0|0|Cessna_150
c207|Cessna 207|Cessna|USA|ga|1968|10.97|10.4|16.2|1050|1750|1|Lycoming IO-520|0|0|Cessna_207
c210|Cessna 210 Centurion|Cessna|USA|ga|1957|11.2|8.6|16.2|1130|1800|1|Continental IO-550|0|0|Cessna_210
c310|Cessna 310|Cessna|USA|ga|1953|10.0|9.0|16.0|1400|2200|2|Continental IO-470|0|0|Cessna_310
c337|Cessna 337 Skymaster|Cessna|USA|ga|1963|11.5|9.1|18.6|1300|2100|2|Continental IO-360|0|0|Cessna_337_Skymaster
c402|Cessna 402|Cessna|USA|ga|1966|12.3|11.0|19.4|1800|2850|2|Continental TSIO-520|0|0|Cessna_402
j3|Piper J-3 Cub|Piper|USA|ga|1937|10.97|6.83|17.0|345|550|1|Continental A-65|0|0|Piper_J-3_Cub
pa18|Piper PA-18 Super Cub|Piper Aircraft|USA|ga|1949|10.77|6.88|16.5|430|790|1|Lycoming O-235|0|0|Piper_PA-18
pa20|Piper PA-20 Pacer|Piper Aircraft|USA|ga|1949|11.0|7.1|17.0|600|1000|1|Lycoming O-290|0|0|Piper_PA-20
pa22|Piper PA-22 Tri-Pacer|Piper Aircraft|USA|ga|1951|11.0|6.25|17.0|550|907|1|Lycoming O-290|0|0|Piper_PA-22
pa24|Piper PA-24 Comanche|Piper Aircraft|USA|ga|1956|11.0|7.9|16.0|850|1400|1|Lycoming IO-540|0|0|Piper_PA-24
pa32|Piper PA-32 Cherokee Six|Piper Aircraft|USA|ga|1963|11.3|8.4|17.0|1000|1630|1|Lycoming IO-540|0|0|Piper_PA-32
pa34|Piper PA-34 Seneca|Piper Aircraft|USA|ga|1971|11.8|8.7|19.2|1240|1900|2|Lycoming O-360|0|0|Piper_PA-34_Seneca
pa38|Piper PA-38 Tomahawk|Piper Aircraft|USA|ga|1977|9.6|7.0|12.6|500|820|1|Lycoming O-235|0|0|Piper_PA-38
musketeer|Beechcraft Musketeer|Beechcraft|USA|ga|1962|9.9|7.8|15.4|700|1150|1|Lycoming O-540|0|0|Beechcraft_Musketeer
baron|Beechcraft Baron|Beechcraft|USA|ga|1960|11.5|9.3|18.4|1600|2500|2|Continental IO-550|0|0|Beechcraft_Baron
kingair200|Beechcraft King Air 200|Beechcraft|USA|ga|1972|16.6|13.3|28.0|3600|5700|2|Pratt & Whitney Canada PT6A|0|0|Beechcraft_King_Air_200
kingair350|Beechcraft King Air 350|Beechcraft|USA|ga|1990|17.4|14.2|29.4|4400|6800|2|Pratt & Whitney Canada PT6A|0|0|Beechcraft_King_Air_350
da50|Diamond DA50|Diamond Aircraft|Austria|ga|2006|12.3|9.2|17.0|1100|1800|1|Continental IO-550|0|0|Diamond_DA50
aa5|Grumman AA-5|Grumman|USA|ga|1970|10.0|7.5|14.0|700|1100|1|Lycoming O-320|0|0|Grumman_AA-5
rv8|Van's Aircraft RV-8|Van's Aircraft|USA|ga|1995|7.6|6.4|10.5|560|900|1|Lycoming IO-540|0|0|Van%27s_Aircraft_RV-8
christavia|Christavia Mk I|Christavia|Canada|ga|1982|10.0|7.0|14.0|500|800|1|Lycoming O-320|0|0|Christavia
tr1|Lockheed TR-1|Lockheed|USA|recon|1981|31.39|19.13|92.9|7000|18200|1|Pratt & Whitney J75|76|0|Lockheed_TR-1
ep3|Lockheed EP-3 Aries|Lockheed|USA|recon|1962|30.37|35.61|120.6|28000|64400|4|Rolls-Royce AE 2100|0|0|Lockheed_EP-3
e4|Boeing E-4|Boeing|USA|recon|1973|59.6|70.7|590.0|185000|375000|4|General Electric CF6|222|37|Boeing_E-4
ac130|Lockheed AC-130|Lockheed|USA|recon|1968|40.4|29.8|162.1|35000|70000|4|Rolls-Royce AE 2100|0|0|Lockheed_AC-130
wc130|Lockheed WC-130|Lockheed|USA|recon|1962|40.4|29.8|162.1|34000|70300|4|Rolls-Royce AE 2100|0|0|Lockheed_WC-130
a12|Lockheed A-12|Lockheed|USA|recon|1962|16.95|30.0|146.0|25000|54000|2|Pratt & Whitney J58|91|60|Lockheed_A-12
d21|Lockheed D-21|Lockheed|USA|recon|1964|5.0|13.0|12.0|4500|8000|1|Marquardt RJ43|0|50|Lockheed_D-21
rf4|McDonnell Douglas RF-4 Phantom II|McDonnell Douglas|USA|recon|1964|11.71|19.2|49.2|14000|28000|2|General Electric J79|79|45|McDonnell_Douglas_F-4_Phantom_II
harriergr3|Hawker Siddeley Harrier GR.3|Hawker Siddeley|UK|vtol|1969|7.7|14.2|18.7|6400|11400|1|Rolls-Royce Pegasus|0|0|Hawker_Siddeley_Harrier
av8bplus|Boeing AV-8B Harrier II Plus|Boeing|USA|vtol|1992|9.25|14.55|21.5|6600|14700|1|Rolls-Royce Pegasus|0|0|McDonnell_Douglas_AV-8B_Harrier_II
f35b|Lockheed Martin F-35B Lightning II|Lockheed Martin|USA|vtol|2008|10.7|15.6|42.7|14700|31800|1|Pratt & Whitney F135|191|40|Lockheed_Martin_F-35B
`;

function parseRow(line: string): AircraftSpec {
  const [
    id, short, maker, country, role, year, span, length, wingArea,
    emptyMass, mtow, engines, engine, thrustKN, sweep, wiki
  ] = line.split('|');

  return {
    id,
    short,
    maker,
    country,
    role: role as AircraftSpec['role'],
    year: Number(year),
    span: Number(span),
    length: Number(length),
    wingArea: Number(wingArea),
    emptyMass: Number(emptyMass),
    mtow: Number(mtow),
    engines: Number(engines),
    engine,
    thrustKN: Number(thrustKN),
    sweep: Number(sweep),
    wiki
  };
}

/** All registry aircraft, parsed once at module load. */
export const AIRCRAFT_REGISTRY: AircraftSpec[] = RAW.trim().split('\n').map(parseRow);

/** Registry entries grouped by role. */
export const AIRCRAFT_BY_ROLE: Record<AircraftSpec['role'], AircraftSpec[]> = {
  fighter: [],
  attack: [],
  bomber: [],
  airliner: [],
  transport: [],
  trainer: [],
  ga: [],
  recon: [],
  vtol: []
};

for (const aircraft of AIRCRAFT_REGISTRY) {
  AIRCRAFT_BY_ROLE[aircraft.role].push(aircraft);
}

/** Look up a single aircraft by its stable id (slug). */
export function findAircraft(id: string): AircraftSpec | undefined {
  return AIRCRAFT_REGISTRY.find((aircraft) => aircraft.id === id);
}

/** Case-insensitive substring search over short name, maker, engine and id. */
export function searchAircraft(query: string): AircraftSpec[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  return AIRCRAFT_REGISTRY.filter(
    (aircraft) =>
      aircraft.short.toLowerCase().includes(needle) ||
      aircraft.maker.toLowerCase().includes(needle) ||
      aircraft.engine.toLowerCase().includes(needle) ||
      aircraft.id.toLowerCase().includes(needle)
  );
}
