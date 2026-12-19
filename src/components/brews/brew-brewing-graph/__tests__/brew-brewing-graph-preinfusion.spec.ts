import { Brew } from '../../../../classes/brew/brew';
import { BrewFlow } from '../../../../classes/brew/brewFlow';
import { Preparation } from '../../../../classes/preparation/preparation';
import { Settings } from '../../../../classes/settings/settings';
import { PREPARATION_STYLE_TYPE } from '../../../../enums/preparations/preparationStyleTypes';
import { BrewBrewingGraphComponent } from '../brew-brewing-graph.component';

function createGraphHarness(options?: { brewMilliseconds?: boolean }) {
  const prep = new Preparation();
  prep.style_type = PREPARATION_STYLE_TYPE.ESPRESSO;

  const settings = new Settings();
  settings.manage_parameters.coffee_blooming_time = true;
  settings.brew_milliseconds = options?.brewMilliseconds ?? false;

  const brew = new Brew();
  spyOn(brew, 'getPreparation').and.returnValue(prep);

  let currentSeconds = 0;
  let currentMilliseconds = 0;

  const brewComponent: any = {
    getTime: () => currentSeconds,
    timer: {
      isTimerRunning: () => false,
      getMilliseconds: () => currentMilliseconds,
    },
    setAutoCoffeeBloomingTime: jasmine
      .createSpy('setAutoCoffeeBloomingTime')
      .and.callFake((sec: number, ms: number) => {
        brew.coffee_blooming_time = sec;
        brew.coffee_blooming_time_milliseconds = ms;
      }),
    resetAutoCoffeeBloomingTime: jasmine
      .createSpy('resetAutoCoffeeBloomingTime')
      .and.callFake(() => {
        brew.coffee_blooming_time = 0;
        brew.coffee_blooming_time_milliseconds = 0;
      }),
  };

  const graph: any = Object.create(BrewBrewingGraphComponent.prototype);
  graph.data = brew;
  graph.settings = settings;
  graph.brewComponent = brewComponent;
  graph.flow_profile_raw = new BrewFlow();
  graph.traces = { pressureTrace: { x: [], y: [] } };
  graph.startingFlowTime = Date.now();
  graph.flowTime = 0;
  graph.flowSecondTick = 0;
  graph.preInfusionPressureSamples = [];
  graph.manualBloomingTimeSet = false;
  graph.preInfusionAutoSet = false;
  graph.uiHelper = {
    toFixedIfNecessary: (val: number, dec: number) => Number(val.toFixed(dec)),
  };
  graph.uiBrewHelper = {
    fieldVisible: (settingVal: boolean) => settingVal,
  };
  graph.bleManager = {
    getScale: () => null,
    getPressureDevice: () => null,
    getTemperatureDevice: () => null,
  };
  graph.platform = { is: () => true };
  graph.smartScaleConnected = () => true;
  graph.pushPressureProfile = jasmine.createSpy('pushPressureProfile');
  graph.setActualPressureInformation = jasmine.createSpy(
    'setActualPressureInformation',
  );
  graph.checkChanges = jasmine.createSpy('checkChanges');
  graph.updateChart = jasmine.createSpy('updateChart');

  return {
    graph,
    brew,
    brewComponent,
    setTime: (seconds: number, milliseconds: number = 0) => {
      currentSeconds = seconds;
      currentMilliseconds = milliseconds;
    },
  };
}

describe('BrewBrewingGraphComponent pump-spike pre-infusion', () => {
  it('calculates pre-infusion time as the time before pressure spikes above ~5 bar line pressure', () => {
    const { graph, brew, setTime } = createGraphHarness();

    const samples: Array<[number, number]> = [
      [0, 0.1],
      [1, 3.2],
      [2, 4.9],
      [5, 5.0],
      [10, 5.1],
      [14, 4.9],
      [15, 5.0],
      [16, 7.6],
      [17, 9.0],
      [22, 9.2],
      [28, 8.8],
    ];

    for (const [sec, bar] of samples) {
      setTime(sec);
      graph.__setPressureFlow({ actual: bar, old: bar });
    }

    expect(brew.coffee_blooming_time).toBe(15);
    expect(brew.coffee_blooming_time_milliseconds).toBe(0);
  });

  it('does not stop walk-back on a flat step above 5 bar', () => {
    const { graph, brew, setTime } = createGraphHarness();

    const samples: Array<[number, number]> = [
      [0, 0.1],
      [5, 4.3],
      [14, 4.3],
      [15, 4.4],
      [16, 6.4],
      [17, 6.5],
      [18, 9.0],
    ];

    for (const [sec, bar] of samples) {
      setTime(sec);
      graph.__setPressureFlow({ actual: bar, old: bar });
    }

    expect(brew.coffee_blooming_time).toBe(15);
  });

  it('finds pump-on knee after slow puck fill and 4.2 bar line-pressure plateau', () => {
    const { graph, brew, setTime } = createGraphHarness();

    const samples: Array<[number, number, number]> = [
      [0, 100, 0.51],
      [2, 100, 0.76],
      [4, 100, 1.14],
      [6, 100, 1.95],
      [7, 100, 2.94],
      [7, 600, 3.51],
      [8, 100, 3.97],
      [8, 600, 4.17],
      [9, 100, 4.22],
      [9, 400, 4.24],
      [9, 800, 4.26],
      [10, 100, 4.34],
      [10, 250, 5.12],
      [10, 450, 6.37],
      [10, 550, 6.81],
      [10, 700, 7.36],
      [10, 950, 7.61],
      [12, 100, 7.69],
    ];

    for (const [sec, ms, bar] of samples) {
      setTime(sec, ms);
      graph.__setPressureFlow({ actual: bar, old: bar });
    }

    expect(brew.coffee_blooming_time).toBe(10);
  });

  it('does not trigger while pressure stays around line pressure (~5 bar)', () => {
    const { graph, brew, brewComponent, setTime } = createGraphHarness();

    for (let sec = 0; sec <= 14; sec++) {
      setTime(sec);
      const bar = sec === 0 ? 0.1 : sec === 1 ? 3.5 : 5.0 + (sec % 2) * 0.2;
      graph.__setPressureFlow({ actual: bar, old: bar });
    }

    expect(brew.coffee_blooming_time).toBe(0);
    expect(brewComponent.setAutoCoffeeBloomingTime).not.toHaveBeenCalled();
  });

  it('records milliseconds when brew_milliseconds is enabled', () => {
    const { graph, brew, setTime } = createGraphHarness({
      brewMilliseconds: true,
    });

    setTime(0, 0);
    graph.__setPressureFlow({ actual: 0.2, old: 0 });
    setTime(2, 0);
    graph.__setPressureFlow({ actual: 4.5, old: 0.2 });
    setTime(14, 750);
    graph.__setPressureFlow({ actual: 4.6, old: 4.5 });
    setTime(15, 400);
    graph.__setPressureFlow({ actual: 7.4, old: 4.6 });
    setTime(16, 100);
    graph.__setPressureFlow({ actual: 9.1, old: 7.4 });

    expect(brew.coffee_blooming_time).toBe(14);
    expect(brew.coffee_blooming_time_milliseconds).toBe(750);
  });

  it('does not overwrite manually set blooming time', () => {
    const { graph, brew, brewComponent, setTime } = createGraphHarness();

    setTime(2);
    graph.__setPressureFlow({ actual: 5.0, old: 0 });
    brew.coffee_blooming_time = 6;
    graph.markManualBloomingTimeSet();

    setTime(15);
    graph.__setPressureFlow({ actual: 5.1, old: 5.0 });
    setTime(16);
    graph.__setPressureFlow({ actual: 9.0, old: 5.1 });

    expect(brew.coffee_blooming_time).toBe(6);
    expect(brewComponent.setAutoCoffeeBloomingTime).not.toHaveBeenCalled();
  });

  it('resets auto-set blooming time on timer reset', async () => {
    const { graph, brew, brewComponent, setTime } = createGraphHarness();

    setTime(2);
    graph.__setPressureFlow({ actual: 4.5, old: 0 });
    setTime(15);
    graph.__setPressureFlow({ actual: 4.6, old: 4.5 });
    setTime(16);
    graph.__setPressureFlow({ actual: 9.0, old: 4.6 });
    expect(brew.coffee_blooming_time).toBe(15);

    await graph.timerReset(undefined);
    expect(brewComponent.resetAutoCoffeeBloomingTime).toHaveBeenCalled();
    expect(brew.coffee_blooming_time).toBe(0);
  });
});
