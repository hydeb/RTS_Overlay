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
  const pass = [
    ['0:00',1,0,0,0,0,3,'Build two houses and queue villagers.','Scout the nearest gap between the forests. Agree with your pocket on which side to wall.'],
    ['1:15',1,5,0,0,0,1,'Send a builder to the narrowest safe gap.','Escort the builder with your scout. Fall back to a shorter wall if the pass is contested.'],
    ['2:30',1,6,2,0,0,1,'Close the gap with palisades.','Build a lumber camp away from the pass. Leave wood for the next house.'],
    ['3:45',1,8,4,0,0,0,'Bring the builder home and lure the first boar.','Check the corners of the wall for gaps. Add houses behind it when safe.'],
    ['5:50',1,12,5,0,0,0,'Lure the second boar and mill the berries.','Call for help if the wall takes damage. Keep the retreat path clear.'],
    ['8:20',1,14,6,3,0,0,'Mine gold and start farms.','Save food for Feudal Age. Ask your pocket to mark a safe rally point.'],
    ['9:35',1,16,7,3,0,0,'Research Loom and advance at 500 food.','Keep wood in reserve for a market and blacksmith. Scout the back of your forest for other paths.'],
    ['12:10',2,14,7,3,0,2,'Build a market and blacksmith.','Train two villagers. Advance when you have 800 food and 200 gold.'],
    ['13:20',2,13,10,5,0,0,'Gather wood for a siege workshop.','Agree on a second defensive line if the first wall falls.'],
    ['16:00',3,13,8,5,0,2,'Build a workshop behind the pass.','Keep your first mangonel behind the wall. Call a retreat before firing near allied units.'],
  ];
  const relics = [
    ...opening,
    ['6:40',1,13,6,0,0,0,'Scout outside your walls for relics.','Mark the closest safe relic for your flank. Leave your gate clear for the escort.'],
    ['8:45',1,14,7,3,0,0,'Add a mining camp and farms.','Keep three on gold and save wood for a barracks, stable and blacksmith.'],
    ['9:35',1,16,7,3,0,0,'Research Loom and advance at 500 food.','Build the barracks while advancing. Ask your flank to watch the route between the gates.'],
    ['12:10',2,14,7,3,0,2,'Build a stable and blacksmith.','Queue two villagers. Advance with 800 food and 200 gold before spending food on scouts.'],
    ['13:20',2,14,9,5,0,0,'Train scouts to escort your first monk.','Keep wood for a monastery. Choose a second relic if the first route is contested.'],
    ['16:00',3,14,7,5,0,2,'Build a monastery inside your gate.','Train a monk when you have 100 gold. Send the scouts ahead to check for spearmen.'],
    ['17:30',3,16,9,7,0,0,'Escort your monk home with the relic.','Store it in the monastery. Tell your flank whether you can send knights or need to defend the next crossing.'],
  ];
  globalThis.Guides = [
    build('Scout Rush','Franks','Arabia','Beginner','1v1','', 'Open with fast cavalry and pressure exposed resources in Feudal Age.', scouts),
    build('Two-Range Archers','Britons','Arabia','Intermediate','2v2','Flank','Pair ranged pressure with a cavalry ally. Agree on a rally point before moving out.', archers),
    build('Fast Castle','Generic','Arena','Beginner','1v1','','Use your walls to reach Castle Age and expand your economy.', castle),
    build('Pocket Scouts','Magyars','Arabia','Intermediate','3v3','Pocket','Support your flank with scouts. Call a target before crossing the map.', [...scouts,['12:10',2,17,9,0,0,0,'Meet your flank’s archers.','Protect them from skirmishers. Keep the scouts moving and report threats.']]),
    build('Crossbow Flank','Ethiopians','Arabia','Advanced','4v4','Flank','Keep archers alive for the Castle Age upgrade. Ask your pocket for cavalry support.', [...archers,['17:00',2,16,11,10,0,0,'Save for Castle Age while reinforcing.','Coordinate the next attack around Crossbowman and Bodkin Arrow.']]),
    build('Dark Age Basics','Generic','Any map','Beginner','1v1','','Practice the opening fourteen villagers with steady town center production.', opening),
    build('Hold the Forest Pass','Teutons','Black Forest','Intermediate','3v3','Flank','Wall a narrow pass early and prepare defensive siege while your pocket builds up.', pass),
    build('Relic Escort','Lithuanians','Arena','Intermediate','4v4','Pocket','Coordinate scouting with a flank and bring the first relic safely through your gate.', relics),
  ];

  // Practice choices, not an evolving tech tree or a prediction of matchups.
  const drills = {
    archers: ['Britons','Chinese','Ethiopians','Italians','Koreans','Mayans','Portuguese','Saracens','Vietnamese'],
    scouts: ['Berbers','Burgundians','Franks','Huns','Lithuanians','Magyars','Mongols','Persians','Poles','Spanish','Tatars'],
    spears: ['Aztecs','Byzantines','Celts','Goths','Incas','Japanese','Slavs','Teutons','Vikings'],
  };
  const civilizations = Object.freeze(Object.values(drills).flat().sort());
  function player(slot, index) {
    if (!slot || !['Flank','Pocket'].includes(slot.role) || typeof slot.civilization !== 'string') {
      throw Error('Choose a civilization and a Flank or Pocket role for each player.');
    }
    const key = slot.civilization.trim().toLowerCase();
    const civ = civilizations.find(name => name.toLowerCase() === key);
    const kind = Object.keys(drills).find(k => drills[k].includes(civ)) || 'flex';
    // Use player numbers even for identical picks. Keep free-text input out of the advice.
    const seat = Number.isInteger(slot.number) && slot.number >= 1 && slot.number <= 8 ? slot.number : index + 1;
    const label = 'Player ' + seat + (civ ? ' (' + civ + ')' : '');
    return { role: slot.role, label, kind };
  }

  function partners(team, self) {
    const others = team.filter(p => p !== self);
    const opposite = others.filter(p => p.role !== self.role);
    // Pair flanks and pockets in roster order. In 3v3 the lone pocket covers both sides.
    if (team.length === 4 && opposite.length === 2) {
      const side = team.filter(p => p.role === self.role).indexOf(self);
      return [opposite[side]];
    }
    return opposite.length ? opposite : others;
  }

  function suggest(slots) {
    if (!Array.isArray(slots) || slots.length < 2 || slots.length > 4) {
      throw Error('Choose two to four players.');
    }
    const team = Array.from(slots, player);
    return team.map(self => {
      const allies = partners(team, self);
      const has = kind => allies.some(p => p.kind === kind);
      const names = allies.map(p => p.label).join(' and ');
      const assignment = self.role === 'Flank'
        ? 'Flank · Mark an exposed resource and a fallback point for ' + names + '. '
        : 'Pocket · Confirm your arrival time with ' + names + '. ';
      let drill;
      if (self.kind === 'archers') {
        drill = has('scouts') ? 'Focus archers on spearmen so allied scouts can reach skirmishers.'
          : has('spears') ? 'Fire from behind allied spearmen. Keep archers together and retreat from skirmishers.'
          : 'Mass archers and add spearmen against cavalry. Avoid trading into skirmishers.';
      } else if (self.kind === 'scouts') {
        drill = has('archers') ? 'Use scouts to clear skirmishers. Pull spearmen toward allied archers.'
          : 'Probe two woodlines with scouts. Disengage from spearmen and request ranged support.';
      } else if (self.kind === 'spears') {
        drill = has('archers') ? 'Keep spearmen beside allied archers. Intercept cavalry without chasing it.'
          : 'Guard the rally point with spearmen and add skirmishers if archers appear.';
      } else {
        drill = has('archers') ? 'Choose a unit to screen allied archers from cavalry and rehearse a covered retreat.'
          : has('scouts') ? 'Agree on a counter to spearmen before allied scouts move out.'
          : 'Agree who screens cavalry and who brings ranged support before leaving home.';
      }
      return assignment + drill;
    });
  }
  globalThis.TeamPlan = Object.freeze({ civilizations, suggest });
})();
