// Original practice drills. Times are targets on the guide clock.
(function () {
  'use strict';
  function build(name, civilization, map, difficulty, team, role, description, rows) {
    const build_order = rows.map(([time, age, food, wood, gold, stone, builder, ...notes]) => ({
      time, age, villager_count: food + wood + gold + stone + builder,
      resources: { food, wood, gold, stone, builder }, notes,
    }));
    return { name, civilization, map, difficulty, team, role, description, build_order, version: '1' };
  }
  const opening = [
    ['0:00',1,0,0,0,0,3,'Build two houses, then gather sheep.','Queue villagers. Send two builders to one house and one to the other. Scout in a circle around your town center.'],
    ['1:15',1,6,0,0,0,0,'Keep six villagers on sheep.','Gather one animal at a time under the town center. Find the first boar and a safe woodline.'],
    ['2:30',1,6,3,0,0,0,'Build a lumber camp with villager 7.','Send the next two villagers to the same woodline. Keep the town center working.'],
    ['2:55',1,7,3,0,0,0,'Lure the first boar with villager 10.','Bring it under the town center and move the shepherds onto it.'],
    ['3:20',1,7,3,0,0,1,'Build a house, then a mill at berries.','Send villagers 12–14 to berries. Watch your remaining boar food.'],
    ['4:35',1,11,3,0,0,0,'Lure the second boar before the first runs out.','Keep four on berries. Use a hunter for the lure and keep a house ahead.'],
  ];
  const scouts = [
    ...opening,
    ['6:15',1,15,3,0,0,0,'Send new villagers to food.','Finish sheep and hunt. Scout the opponent’s exposed woodlines.'],
    ['7:05',1,15,5,0,0,0,'Research Loom and save 500 food.','Advance to Feudal Age as soon as you can. Shift workers to wood while advancing.'],
    ['8:15',1,10,8,0,0,2,'Build a barracks and a house.','Keep enough wood for a stable. Bring your scout home if needed.'],
    ['9:40',2,10,8,0,0,2,'Build a stable with two villagers.','Resume villager production. Research Double-Bit Axe when affordable.'],
    ['10:40',2,14,8,0,0,0,'Train scouts and add farms.','Look for exposed villagers. Avoid spearmen and town center fire.'],
  ];
  const archers = [
    ...opening,
    ['6:40',1,13,6,0,0,0,'Add a second lumber camp.','Keep your food income high until you can advance.'],
    ['7:30',1,14,7,0,0,0,'Research Loom and click Feudal at 500 food.','Move four food workers to wood and three to gold during the transition.'],
    ['8:35',1,7,9,3,0,2,'Build a barracks and a mining camp.','Secure gold with short walls. Leave room for archery ranges.'],
    ['10:05',2,7,9,3,0,2,'Build an archery range.','Keep producing villagers. Add a second range once wood and gold allow.'],
    ['11:45',2,8,10,7,0,0,'Mass archers and add a blacksmith.','Research Fletching before committing. Coordinate with scouts to cover skirmishers.'],
  ];
  const castle = [
    ...opening,
    ['7:05',1,14,6,0,0,0,'Add farms as hunt runs out.','Keep both lumber camps safe. Plan for a market and blacksmith.'],
    ['9:35',1,16,7,3,0,0,'Mine gold and advance to Feudal.','Get Loom if needed. Reserve 800 food and 200 gold for Castle Age.'],
    ['11:55',2,14,7,3,0,2,'Build a market and blacksmith.','Queue two villagers, then click Castle Age when affordable.'],
    ['13:10',2,15,10,3,0,0,'Prepare wood for extra town centers.','Scout the next gold and stone. Keep building houses.'],
    ['15:30',3,14,8,3,0,3,'Add a town center at wood and gold.','Keep the economy growing. Adjust the boom if you see siege pressure.'],
  ];
  globalThis.Guides = [
    build('Scout Rush','Franks','Arabia','Beginner','1v1','', 'Open with fast cavalry and pressure exposed resources in Feudal Age.', scouts),
    build('Two-Range Archers','Britons','Arabia','Intermediate','2v2','Flank','Pair ranged pressure with a cavalry ally. Agree on a rally point before moving out.', archers),
    build('Fast Castle','Generic','Arena','Beginner','1v1','','Use your walls to reach Castle Age and expand your economy.', castle),
    build('Pocket Scouts','Magyars','Arabia','Intermediate','3v3','Pocket','Support your flank with scouts. Call a target before crossing the map.', [...scouts,['12:10',2,17,9,0,0,0,'Meet your flank’s archers.','Protect them from skirmishers. Keep the scouts moving and report threats.']]),
    build('Crossbow Flank','Ethiopians','Arabia','Advanced','4v4','Flank','Keep archers alive for the Castle Age upgrade. Ask your pocket for cavalry support.', [...archers,['17:00',2,16,11,10,0,0,'Save for Castle Age while reinforcing.','Coordinate the next attack around Crossbowman and Bodkin Arrow.']]),
    build('Dark Age Basics','Generic','Any map','Beginner','1v1','','Practice the opening fourteen villagers with steady town center production.', opening),
  ];
})();
