import Busy from '@civ-clone/core-unit/Rules/Busy';
import Effect from '@civ-clone/core-rule/Effect';
import Player from '@civ-clone/core-player/Player';
import { Seen } from '@civ-clone/base-unit-seen/Rules/Seen';
import Sleep from '../Sleep';
import Turn from '@civ-clone/core-turn-based-game/Turn';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import Unit from '@civ-clone/core-unit/Unit';
import UnitRegistry from '@civ-clone/core-unit/UnitRegistry';
import { Warrior } from '@civ-clone/civ1-unit/Units';
import Yield from '@civ-clone/core-yield/Yield';
import YieldRule from '@civ-clone/core-unit/Rules/Yield';
import { expect } from 'chai';
import { instance as busyRegistryInstance } from '@civ-clone/core-unit/BusyRegistry';
import { instance as unitRegistryInstance } from '@civ-clone/core-unit/UnitRegistry';
import simpleRLELoader from '@civ-clone/simple-world-generator/tests/lib/simpleRLELoader';

// civ-clone/web-renderer#248
describe('Sleeping, loaded into a game with its own registries', (): void => {
  it("wakes for enemies in the context's `units`, not the module instance", async (): Promise<void> => {
    const rules = new RuleRegistry(),
      context = { units: new UnitRegistry() },
      world = await simpleRLELoader(rules)('36G', 6, 6),
      unit = new Warrior(null, new Player(), world.get(1, 1), rules),
      enemy = new Warrior(null, new Player(), world.get(2, 2), rules);

    rules.register(
      new YieldRule(
        new Effect((unit: Unit, unitYield: Yield) => unitYield.add(2))
      )
    );

    const busy = busyRegistryInstance.rebuild('Sleeping', unit, context);

    unitRegistryInstance.register(enemy);

    try {
      expect(busy.validate()).to.false;

      context.units.register(enemy);

      expect(busy.validate()).to.true;
    } finally {
      unitRegistryInstance.unregister(enemy);
    }
  });

  // civ-clone/web-renderer#2571
  it("sleeps on beside one the context's `rules` hide from its player", async (): Promise<void> => {
    const rules = new RuleRegistry(),
      context = { rules, units: new UnitRegistry() },
      world = await simpleRLELoader(rules)('36G', 6, 6),
      unit = new Warrior(null, new Player(), world.get(1, 1), rules),
      enemy = new Warrior(null, new Player(), world.get(2, 2), rules);

    let found = false;

    rules.register(
      new YieldRule(
        new Effect((unit: Unit, unitYield: Yield) => unitYield.add(2))
      ),
      new Seen(new Effect((): boolean => found))
    );
    context.units.register(unit, enemy);

    const restored = busyRegistryInstance.rebuild('Sleeping', unit, context);

    unit.action(
      new Sleep(
        unit.tile(),
        unit.tile(),
        unit,
        rules,
        new Turn(),
        context.units
      )
    );

    const wakes = (): boolean[] =>
      [restored, unit.busy() as Busy].map((busy) => busy.validate());

    expect(wakes()).to.deep.equal([false, false]);
    found = true;
    expect(wakes()).to.deep.equal([true, true]);
  });
});
