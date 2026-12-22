"""Build src/data/foods.json from the USDA National Nutrient Database, Release 28.

Usage: python3 scripts/build_foods.py path/to/ABBREV.txt

ABBREV.txt is USDA public-domain data (also shipped in the npm package
"fda-nutrient-database"). Values are kcal and grams per 100 g. USDA carbohydrate
includes fibre; it is subtracted here to match how European labels count it.
"""
import json
import sys

# id | USDA number | Spanish | English | serving in g | serving (es) | serving (en) | search words
FOODS = """
chicken-breast|05064|Pechuga de pollo asada|Roast chicken breast|150|1 pechuga|1 breast|pollo carne
chicken-thigh|05098|Muslo de pollo asado|Roast chicken thigh|120|1 muslo|1 thigh|pollo carne
turkey-breast|05220|Pechuga de pavo asada|Roast turkey breast|120|1 filete|1 fillet|carne
beef-steak|13455|Filete de ternera|Beef steak|150|1 filete|1 steak|carne vaca solomillo
beef-mince|23564|Carne picada de ternera|Beef mince|120|1 ración|1 serving|hamburguesa burger
pork-loin|10061|Solomillo de cerdo|Pork tenderloin|130|1 ración|1 serving|carne lomo
ham|07029|Jamón cocido|Cooked ham|50|2 lonchas|2 slices|york fiambre
chorizo|07019|Chorizo|Chorizo|30|6 rodajas|6 slices|embutido
bacon|10862|Beicon|Bacon|20|2 lonchas|2 slices|panceta bacon
salmon|15237|Salmón al horno|Baked salmon|150|1 lomo|1 fillet|pescado
cod|15016|Bacalao o merluza al horno|Baked cod|150|1 lomo|1 fillet|pescado blanco
tuna-can|15121|Atún al natural|Tuna in water|60|1 lata pequeña|1 small tin|pescado conserva
tuna-oil|15119|Atún en aceite|Tuna in oil|60|1 lata pequeña|1 small tin|pescado conserva
sardines|15088|Sardinas en aceite|Sardines in oil|85|1 lata|1 tin|pescado conserva
prawns|15271|Gambas cocidas|Cooked prawns|100|1 ración|1 serving|marisco langostinos shrimp
mussels|15165|Mejillones al vapor|Steamed mussels|100|1 ración|1 serving|marisco
squid|15176|Calamares fritos|Fried squid|120|1 ración|1 serving|marisco
egg-boiled|01129|Huevo cocido|Boiled egg|50|1 huevo|1 egg|huevos
egg-fried|01128|Huevo frito|Fried egg|46|1 huevo|1 egg|huevos
egg-omelette|01130|Tortilla francesa|Omelette|110|2 huevos|2 eggs|huevos
egg-white|01124|Clara de huevo|Egg white|100|3 claras|3 whites|huevos
tofu|16277|Tofu firme|Firm tofu|125|1/2 bloque|1/2 block|soja vegano
lentils|16070|Lentejas cocidas|Cooked lentils|200|1 plato|1 plate|legumbres
chickpeas|16057|Garbanzos cocidos|Cooked chickpeas|200|1 plato|1 plate|legumbres
white-beans|16050|Alubias blancas cocidas|Cooked white beans|200|1 plato|1 plate|legumbres judías
kidney-beans|16033|Alubias rojas cocidas|Cooked kidney beans|200|1 plato|1 plate|legumbres frijoles
hummus|16158|Hummus|Hummus|50|2 cucharadas|2 tablespoons|garbanzos
milk-whole|01077|Leche entera|Whole milk|250|1 vaso|1 glass|lácteos
milk-semi|01174|Leche semidesnatada|Semi-skimmed milk|250|1 vaso|1 glass|lácteos
milk-skim|01085|Leche desnatada|Skimmed milk|250|1 vaso|1 glass|lácteos
soy-drink|16222|Bebida de soja sin azúcar|Unsweetened soy drink|250|1 vaso|1 glass|leche vegetal
yogurt|01116|Yogur natural|Plain yoghurt|125|1 yogur|1 pot|lácteos
yogurt-greek|01293|Yogur griego|Greek yoghurt|125|1 yogur|1 pot|lácteos
yogurt-greek-0|01256|Yogur griego 0 %|0% Greek yoghurt|125|1 yogur|1 pot|lácteos skyr desnatado
cheese-semi|01022|Queso semicurado (tipo gouda)|Semi-hard cheese (gouda)|30|2 lonchas|2 slices|lácteos manchego
mozzarella|01026|Mozzarella|Mozzarella|60|1/2 bola|1/2 ball|queso lácteos
cottage|01015|Queso cottage|Cottage cheese|100|1/2 tarrina|1/2 tub|requesón queso fresco lácteos
cream-cheese|01017|Queso crema|Cream cheese|25|1 cucharada|1 tablespoon|untar lácteos
feta|01019|Queso feta|Feta|40|1 ración|1 serving|lácteos
parmesan|01033|Queso parmesano|Parmesan|15|1 cucharada|1 tablespoon|lácteos curado
whey|14066|Proteína en polvo (batido)|Protein powder (shake)|30|1 cacito|1 scoop|whey suero batido
rice|20045|Arroz blanco cocido|Cooked white rice|180|1 plato|1 plate|cereales
rice-brown|20037|Arroz integral cocido|Cooked brown rice|180|1 plato|1 plate|cereales
pasta|20121|Pasta cocida|Cooked pasta|200|1 plato|1 plate|macarrones espaguetis
pasta-whole|20125|Pasta integral cocida|Cooked wholemeal pasta|200|1 plato|1 plate|macarrones espaguetis
couscous|20029|Cuscús cocido|Cooked couscous|180|1 plato|1 plate|cereales
quinoa|20137|Quinoa cocida|Cooked quinoa|180|1 plato|1 plate|cereales
oats|08402|Copos de avena|Rolled oats|50|5 cucharadas|5 tablespoons|cereales porridge
cornflakes|08020|Copos de maíz|Corn flakes|30|1 bol|1 bowl|cereales desayuno
granola|08037|Granola|Granola|45|1 bol pequeño|1 small bowl|cereales muesli
bread|18029|Pan de barra|French bread|60|1 trozo|1 piece|baguette
bread-sliced|18069|Pan de molde|Sliced white bread|52|2 rebanadas|2 slices|tostada
bread-whole|18075|Pan integral|Wholemeal bread|60|2 rebanadas|2 slices|tostada molde
wrap|18364|Tortilla de trigo|Flour tortilla|49|1 tortilla|1 tortilla|wrap burrito
potato|11367|Patata cocida|Boiled potato|200|1 mediana|1 medium|patatas
potato-baked|11363|Patata asada|Baked potato|200|1 mediana|1 medium|patatas
fries|11403|Patatas fritas al horno|Oven chips|130|1 ración|1 serving|patatas
sweet-potato|11510|Boniato cocido|Boiled sweet potato|180|1 mediano|1 medium|batata
tomato|11529|Tomate|Tomato|120|1 mediano|1 medium|verdura
lettuce|11251|Lechuga|Lettuce|80|1 bol|1 bowl|verdura ensalada
cucumber|11205|Pepino|Cucumber|100|1/2 pepino|1/2 cucumber|verdura
carrot|11124|Zanahoria|Carrot|70|1 zanahoria|1 carrot|verdura
pepper|11821|Pimiento rojo|Red pepper|120|1 pimiento|1 pepper|verdura
broccoli|11091|Brócoli cocido|Cooked broccoli|200|1 plato|1 plate|verdura
cauliflower|11136|Coliflor cocida|Cooked cauliflower|200|1 plato|1 plate|verdura
spinach|11457|Espinacas frescas|Fresh spinach|50|1 puñado|1 handful|verdura
courgette|11478|Calabacín cocido|Cooked courgette|200|1 plato|1 plate|verdura
mushrooms|11260|Champiñones|Mushrooms|100|1 ración|1 serving|setas verdura
green-beans|11053|Judías verdes cocidas|Cooked green beans|200|1 plato|1 plate|verdura
peas|11305|Guisantes cocidos|Cooked peas|100|1 ración|1 serving|verdura legumbres
tomato-sauce|11549|Tomate triturado|Tomato passata|80|4 cucharadas|4 tablespoons|salsa
banana|09040|Plátano|Banana|120|1 plátano|1 banana|fruta
apple|09003|Manzana|Apple|180|1 manzana|1 apple|fruta
orange|09200|Naranja|Orange|150|1 naranja|1 orange|fruta
mandarin|09218|Mandarina|Mandarin|85|1 mandarina|1 mandarin|fruta
pear|09252|Pera|Pear|170|1 pera|1 pear|fruta
strawberries|09316|Fresas|Strawberries|150|1 bol|1 bowl|fruta
blueberries|09050|Arándanos|Blueberries|80|1 puñado|1 handful|fruta
grapes|09132|Uvas|Grapes|120|1 racimo|1 bunch|fruta
kiwi|09148|Kiwi|Kiwi|75|1 kiwi|1 kiwi|fruta
watermelon|09326|Sandía|Watermelon|250|1 tajada|1 slice|fruta
dates|09421|Dátiles|Dates|48|2 dátiles|2 dates|fruta
avocado|09037|Aguacate|Avocado|75|1/2 aguacate|1/2 avocado|fruta grasa
olive-oil|04053|Aceite de oliva|Olive oil|10|1 cucharada|1 tablespoon|grasa
butter|01001|Mantequilla|Butter|10|1 porción|1 pat|grasa
olives|09195|Aceitunas verdes|Green olives|30|10 aceitunas|10 olives|aperitivo
almonds|12061|Almendras|Almonds|30|1 puñado|1 handful|frutos secos
walnuts|12155|Nueces|Walnuts|30|1 puñado|1 handful|frutos secos
peanut-butter|16097|Crema de cacahuete|Peanut butter|20|1 cucharada|1 tablespoon|frutos secos
honey|19296|Miel|Honey|15|1 cucharada|1 tablespoon|dulce azúcar
sugar|19335|Azúcar|Sugar|5|1 cucharadita|1 teaspoon|dulce
jam|19297|Mermelada|Jam|20|1 cucharada|1 tablespoon|dulce
dark-chocolate|19904|Chocolate negro 70 %|70% dark chocolate|20|2 onzas|2 squares|dulce
biscuits|18155|Galletas de mantequilla|Butter biscuits|30|4 galletas|4 biscuits|dulce
croissant|18239|Cruasán|Croissant|57|1 cruasán|1 croissant|bollería dulce
ice-cream|19095|Helado de vainilla|Vanilla ice cream|75|1 bola grande|1 large scoop|dulce postre
crisps|19411|Patatas de bolsa|Crisps|30|1 bolsa pequeña|1 small bag|snack chips
pizza|21224|Pizza de queso|Cheese pizza|200|1/2 pizza|1/2 pizza|
orange-juice|09206|Zumo de naranja|Orange juice|200|1 vaso|1 glass|bebida
cola|14148|Refresco de cola|Cola|330|1 lata|1 can|bebida
beer|14003|Cerveza|Beer|330|1 tercio|1 bottle|bebida alcohol
wine|14096|Vino tinto|Red wine|125|1 copa|1 glass|bebida alcohol
"""

# Everyday dishes, added up from their ingredients (USDA number:grams per serving).
DISHES = """
spanish-omelette|Tortilla de patatas|Spanish potato omelette|1 pincho grande|1 large slice|11367:85 01123:50 04053:10 11282:10|huevo patata
milk-coffee|Café con leche|Coffee with milk|1 taza|1 cup|01174:120 14209:60|bebida desayuno
tomato-toast|Tostada con tomate y aceite|Toast with tomato and olive oil|1 tostada|1 toast|18029:60 11529:40 04053:10|pan desayuno
gazpacho|Gazpacho|Gazpacho|1 vaso|1 glass|11529:180 11205:25 11821:20 11282:5 04053:10|sopa verdura
mixed-salad|Ensalada mixta|Mixed salad|1 plato|1 plate|11251:80 11529:80 11282:20 11124:20 09195:15 04053:10|verdura
ham-cheese-roll|Bocadillo de jamón cocido y queso|Ham and cheese roll|1 bocadillo|1 roll|18029:90 07029:40 01022:25|pan
chicken-rice|Pollo con arroz|Chicken with rice|1 plato|1 plate|20045:180 05064:120 11821:30 04053:8|carne
pasta-bolognese|Pasta boloñesa|Pasta bolognese|1 plato|1 plate|20121:180 23564:80 11549:80 04053:5|carne
lentil-stew|Lentejas con chorizo|Lentil and chorizo stew|1 plato|1 plate|16070:200 11124:30 11367:40 07019:20 04053:5|legumbres guiso
tuna-salad|Ensalada de atún y huevo|Tuna and egg salad|1 plato|1 plate|11251:80 11529:80 15121:60 01129:50 04053:10|verdura pescado
"""


def main(path):
    usda = {}
    with open(path, encoding="latin-1") as f:
        for line in f:
            c = [x.strip("~\r\n") for x in line.split("^")]
            num = lambda i: float(c[i] or 0)
            usda[c[0]] = (num(3), num(4), max(0.0, num(7) - num(8)), num(5))
    out = []
    for line in FOODS.strip().splitlines():
        id_, ndb, es, en, g, ses, sen, tags = line.split("|")
        kcal, p, c, f = usda[ndb]
        out.append(dict(id=id_, usda=ndb, name=dict(es=es, en=en), serving=dict(g=int(g), es=ses, en=sen), per100=[round(kcal), round(p, 1), round(c, 1), round(f, 1)], tags=tags))
    for line in DISHES.strip().splitlines():
        id_, es, en, ses, sen, items, tags = line.split("|")
        parts = [(usda[n], float(g)) for n, g in (i.split(":") for i in items.split())]
        total = sum(g for _, g in parts)
        per100 = [sum(v[i] * g for v, g in parts) / total for i in range(4)]
        out.append(dict(id=id_, usda=[i.split(":")[0] for i in items.split()], name=dict(es=es, en=en), serving=dict(g=round(total), es=ses, en=sen), per100=[round(per100[0])] + [round(x, 1) for x in per100[1:]], tags=tags))
    assert len({o["id"] for o in out}) == len(out)
    with open("src/data/foods.json", "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join("  " + json.dumps(o, ensure_ascii=False) for o in out) + "\n]\n")
    print(len(out), "foods")


main(sys.argv[1])
