import { PREPARATION_STYLE_TYPE } from '../../../enums/preparations/preparationStyleTypes';
import { Preparation } from '../preparation';

describe('Preparation basket weight parsing', () => {
  it('parses basket weight from various gram formats', () => {
    expect(Preparation.parseBasketWeightFromName('15g basket')).toBe(15);
    expect(Preparation.parseBasketWeightFromName('15 g basket')).toBe(15);
    expect(Preparation.parseBasketWeightFromName('Flair 58 (15.5g)')).toBe(
      15.5,
    );
    expect(Preparation.parseBasketWeightFromName('Espresso - 18gr')).toBe(18);
    expect(Preparation.parseBasketWeightFromName('Machine 20 grams')).toBe(20);
    expect(
      Preparation.parseBasketWeightFromName('Gaggia Classic Pro'),
    ).toBeNull();
    expect(
      Preparation.parseBasketWeightFromName('58mm portafilter'),
    ).toBeNull();
    expect(Preparation.parseBasketWeightFromName('100g roaster')).toBeNull();
  });

  it('returns default basket weight only for espresso preparations', () => {
    const espresso = new Preparation();
    espresso.name = 'Espresso 15g basket';
    espresso.style_type = PREPARATION_STYLE_TYPE.ESPRESSO;
    expect(espresso.getDefaultBasketWeight()).toBe(15);

    const pourOver = new Preparation();
    pourOver.name = 'V60 15g';
    pourOver.style_type = PREPARATION_STYLE_TYPE.POUR_OVER;
    expect(pourOver.getDefaultBasketWeight()).toBeNull();
  });

  it('prefers selected tool basket weight over preparation name and falls back to name', () => {
    const espresso = new Preparation();
    espresso.name = 'Espresso 15g basket';
    espresso.style_type = PREPARATION_STYLE_TYPE.ESPRESSO;
    espresso.addTool('VST 18g basket');
    espresso.addTool('Puck screen');

    const vstToolUuid = espresso.tools[0].config.uuid;
    const puckScreenUuid = espresso.tools[1].config.uuid;

    expect(espresso.getDefaultBasketWeight([vstToolUuid])).toBe(18);
    expect(espresso.getDefaultBasketWeight([puckScreenUuid])).toBe(15);
    expect(espresso.getDefaultBasketWeight([])).toBe(15);
  });

  it('falls back to active preparation tools when prep name has no weight and no tools are selected', () => {
    const espresso = new Preparation();
    espresso.name = 'Quickmills Vetrano HX';
    espresso.style_type = PREPARATION_STYLE_TYPE.ESPRESSO;
    espresso.addTool('15g 49mm stepdown basket');
    espresso.addTool('paper + screen on top of puck');

    expect(espresso.getDefaultBasketWeight([])).toBe(15);
    expect(espresso.getDefaultBasketWeight()).toBe(15);
  });
});
