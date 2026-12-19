const GUIDE_LICH = `1: гем: Unearth — стартовый скилл (пляж). Пока им чистишь мобов
1: шмот: Приоритет на всём шмоте в Акте 1: +уровень хаос/всех спеллов, Spell/Chaos Damage, Max Life, затем резисты (сначала Cold — босс Акта 1 бьёт холодом), затем броня/ES
2: гем: Contagion — квест Renley (Акт 1). Саппорты: Unleash, позже Magnified Area I
3: гем: Volcano — гем 1 ур. с Mysterious Campsite в Clearfell. Саппорт Burgeon I. Нужна Strength: возьми Str-ноду на дереве или шмот со Str
3: пассивки: Пока качаешься, бери ноды на урон: Potent Incantation, Lingering Horror, Void, Dark Entries
5: гем: Entangle — гем 2 ур. из механики лиги в Red Vale (тоже Str/Int)
6: гем: Essence Drain — гем 3 ур. от Rust King в Red Vale. Саппорты: Swift Affliction I и Chain I. Это твой главный скилл — прокачивай его гем в первую очередь
8: гем: Ravenous Swarm или Withering Presence — Spirit-гем у Freythorn (бюджет Spirit 30). Саппорт: Corrosion (на Swarm) или Prolonged Duration I (на Presence)
10: гем: Bonestorm — гем 5 ур. за квест Leitis (Акт 1). Саппорты: Burgeon I и Zenith I
10: гем: Приоритет прокачки гемов: Essence Drain → Contagion → Bonestorm
10: шмот: Оружие: Withered Wand с Chaos Bolt (стаки Wither на боссах) или Voltaic Staff. Мувспид на ботинки — смотри вендоров, регекс: \\d+% i.+mov|^\\+.*ills$|\\d.+m life
12: пассивки: Как только на шмоте появится Energy Shield — бери ноды на ES: Melding, Heavy Buffer
15: гем: Акт 3: появятся Despair и Dark Effigy — добавь в ротацию на боссов (Despair режет хаос-рес, Effigy ставь 2 раза пока на боссе Contagion и Essence Drain)
15: квест: Акт 2, Valley of the Titans — Medallion: +1 слот чарма. Акт 3 — Venom Crypts: Stun Threshold
15: асценданси: Иди на Lich. Ключевая нода — Eternal Life (даёт снижение входящего урона, но ES-рекавери надо прокачивать — смотри ниже)
25: квест: Акт 4: награды за резисты (Tawhoa/Tasalio/Ngamahu +5% к стихиям). Награду Life Flask поставь сначала, в эндгейме поменяешь на Mana
30: ресы: Закрывай стихийные резисты до 75% (ориентир, Акт 4+). Следи за маной — она кончается быстро: флаконы маны и Mana on Kill
35: пассивки: Ставь максимум нод на % ES и скорость/старт зарядки ES. Цель ~10K ES в эндгейме. Контрит проблему «ES кончился — умер быстро» ноды Convalescence и быстрый старт зарядки`;


/* Уровни: требования самих камней (poe2db) и уровень локации Испытания Сехем */
const GUIDE_PF=`1: гем: Escape Shot | Основная кнопка до 14 уровня: урон, заморозка и отскок назад. Саппорт Ice Bite I
3: шмот: Сапоги со скоростью бега | Надевай первые же, остальные статы пока не важны
6: гем: Snipe | Не обязательно, но удобно: один жирный выстрел по боссам и редким. Саппорты Elemental Armament I и Cold Attunement
8: шмот: Лук с большим физуроном | До Следопыта весь урон от него. Валюту не вливай, потом лук снимешь
10: шмот: Физурон, здоровье, резисты | «Добавляет от X до Y физического урона» на кольцах, амулете и перчатках останется с билдом до конца
11: гем: Herald of Ice | Держи включённым. Нужно 30 духа, их даёт Хозяин в Туманах во Фрейторне. Саппорт Elemental Armament I
14: гем: Ice Shot | Основной скилл до асценданси, чистит паки. Саппорты Elemental Armament I и Cold Attunement
22: асценданси: Испытание Сехем, бери Следопыта | Акт 2. Первые очки в «Варку смеси», она и даёт Взрывную смесь
22: гем: Explosive Concoction | С этого момента единственная кнопка. Лук снять: работает только с пустыми руками. Жрёт заряды фласки маны
22: гем: Frost Bomb и Elemental Weakness | На боссов и жирных редких, перед Взрывной смесью
25: ресы: Огонь, холод, молния до 75% | К концу сюжета. Без капа будет больно`;
const BUILD={flask:['Escape Shot','Snipe','Herald of Ice','Ice Shot','Explosive Concoction','Frost Bomb','Elemental Weakness'],spell:['Unearth','Contagion','Volcano','Entangle','Essence Drain','Ravenous Swarm','Bonestorm','Despair']};
// откуда берётся умение (poe2db, раздел «От кого»)
const SRC={'Escape Shot':'неогранённый камень умения 1 уровня или выше','Snipe':'неогранённый камень умения 3 уровня или выше','Herald of Ice':'неогранённый камень духа 4 уровня или выше','Ice Shot':'неогранённый камень умения 5 уровня или выше','Explosive Concoction':'талант Следопыта «Варка смеси», камень не нужен','Frost Bomb':'неогранённый камень умения 1 уровня или выше','Elemental Weakness':'неогранённый камень умения 7 уровня или выше'};
const GLOSS={'Explosive Concoction':'Взрывная смесь','Snipe':'Прицельный выстрел','Ice Shot':'Ледяной выстрел','Herald of Ice':'Вестник льда','Freezing Salvo':'Замораживающий залп','Frost Bomb':'Морозная бомба','Elemental Weakness':'Уязвимость к стихиям','Escape Shot':'Выстрел с отскоком','Ice Bite I':'Укус льда I','Elemental Armament I':'Стихийное оружие I','Cold Attunement':'Власть холода','Rapid Attacks I':'Быстрые атаки I','Unearth':'Эксгумация','Contagion':'Инфекция','Volcano':'Вулкан','Entangle':'Оплетение','Essence Drain':'Похищение сущности','Ravenous Swarm':'Прожорливый рой','Withering Presence':'Истощающее присутствие','Bonestorm':'Буря костей','Unleash':'Высвобождение','Magnified Area I':'Увеличенная область I','Burgeon I':'Разрастание I','Swift Affliction I':'Стремительный недуг I','Chain I':'Цепь I','Corrosion':'Коррозия','Zenith I':'Зенит I','Prolonged Duration I':'Продление I','Despair':'Отчаяние','Dark Effigy':'Тёмное чучело','Chaos Bolt':'Снаряд хаоса','Eternal Life':'Вечная жизнь','Pathfinder':'Следопыт','Lich':'Лич','Infernalist':'Инферналист','Witch':'Ведьма','Ranger':'Охотница','Trial of the Sekhemas':'Испытание Сехем'};
const GL_RE=new RegExp('(?<![\\w-])('+Object.keys(GLOSS).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\w])','g');
