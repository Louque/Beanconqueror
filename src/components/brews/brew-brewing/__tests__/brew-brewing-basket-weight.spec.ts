import { Brew } from '../../../../classes/brew/brew';
import { Preparation } from '../../../../classes/preparation/preparation';
import { Settings } from '../../../../classes/settings/settings';
import { PREPARATION_STYLE_TYPE } from '../../../../enums/preparations/preparationStyleTypes';
import { BrewBrewingComponent } from '../brew-brewing.component';

function createBrewingHarness(options?: {
  isEdit?: boolean;
  prepName?: string;
  styleType?: PREPARATION_STYLE_TYPE;
  grindWeightVisible?: boolean;
  beanWeightInVisible?: boolean;
}) {
  const prep = new Preparation();
  prep.name = options?.prepName ?? 'Espresso 15g basket';
  prep.style_type = options?.styleType ?? PREPARATION_STYLE_TYPE.ESPRESSO;
  prep.addTool('VST 18g basket');

  const settings = new Settings();
  settings.manage_parameters.grind_weight = options?.grindWeightVisible ?? true;
  settings.manage_parameters.bean_weight_in =
    options?.beanWeightInVisible ?? true;

  const brew = new Brew();
  const component: any = Object.create(BrewBrewingComponent.prototype);
  component.isEdit = options?.isEdit ?? false;
  component.data = brew;
  component.settings = settings;
  component.choosenPreparation = prep;
  component.getPreparation = () => prep;
  component.uiBrewHelper = {
    fieldVisible: (settingVal: boolean) => settingVal,
  };
  component.checkChanges = jasmine.createSpy('checkChanges');

  return { component, brew, prep, settings };
}

describe('BrewBrewingComponent default basket weight', () => {
  it('sets both grind_weight and bean_weight_in when visible', () => {
    const { component, brew } = createBrewingHarness();

    component.applyDefaultBasketWeight();

    expect(brew.grind_weight).toBe(15);
    expect(brew.bean_weight_in).toBe(15);
  });

  it('sets only visible weight fields', () => {
    const { component, brew } = createBrewingHarness({
      grindWeightVisible: true,
      beanWeightInVisible: false,
    });

    component.applyDefaultBasketWeight();

    expect(brew.grind_weight).toBe(15);
    expect(brew.bean_weight_in).toBe(0);
  });

  it('respects onlyIfUnset when repeating a brew', () => {
    const { component, brew } = createBrewingHarness();
    brew.grind_weight = 16.5;
    brew.bean_weight_in = 0;

    component.applyDefaultBasketWeight({ onlyIfUnset: true });

    expect(brew.grind_weight).toBe(16.5);
    expect(brew.bean_weight_in).toBe(15);
  });

  it('updates weight when selecting a basket preparation tool', () => {
    const { component, brew, prep } = createBrewingHarness();
    const vstToolUuid = prep.tools[0].config.uuid;

    component.preparationToolsChanged([vstToolUuid]);

    expect(brew.grind_weight).toBe(18);
    expect(brew.bean_weight_in).toBe(18);
  });

  it('does not overwrite weights in edit mode', () => {
    const { component, brew } = createBrewingHarness({ isEdit: true });
    brew.grind_weight = 14;
    brew.bean_weight_in = 14;

    component.applyDefaultBasketWeight();

    expect(brew.grind_weight).toBe(14);
    expect(brew.bean_weight_in).toBe(14);
  });
});
