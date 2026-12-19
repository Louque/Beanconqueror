import { Brew } from '../../../../classes/brew/brew';
import { BrewAddComponent } from '../brew-add.component';

describe('BrewAddComponent VoiceOver Magic Tap', () => {
  let component: BrewAddComponent;
  let timer: jasmine.SpyObj<any>;
  let brewing: jasmine.SpyObj<any>;
  let modal: HTMLElement;

  beforeEach(() => {
    const element = document.createElement('brew-add');
    modal = document.createElement('ion-modal');
    modal.appendChild(element);
    timer = jasmine.createSpyObj('timer', [
      'isTimerRunning',
      'getSeconds',
      'getMilliseconds',
      'resetWithoutEmit',
    ]);
    timer.isTimerRunning.and.returnValue(false);
    timer.getSeconds.and.returnValue(0);
    timer.getMilliseconds.and.returnValue(0);
    brewing = jasmine.createSpyObj('brewing', [
      'timerReset',
      'timerStartPressed',
    ]);
    brewing.timer = timer;
    brewing.timerReset.and.resolveTo();
    brewing.timerStartPressed.and.resolveTo();
    component = Object.assign(Object.create(BrewAddComponent.prototype), {
      magicTapActive: true,
      magicTapBusy: false,
      elementRef: { nativeElement: element },
      modalController: { getTop: () => Promise.resolve(modal) },
      brewBrewing: brewing,
    });
  });

  it('uses the normal start path for a zero-time timer', async () => {
    await component.handleVoiceOverMagicTap();

    expect(brewing.timerStartPressed).toHaveBeenCalledOnceWith(undefined);
    expect(timer.resetWithoutEmit).not.toHaveBeenCalled();
    expect(brewing.timerReset).not.toHaveBeenCalled();
  });

  it('awaits reset before starting a previously used timer', async () => {
    timer.getSeconds.and.returnValue(42);
    let finishReset: () => void;
    brewing.timerReset.and.returnValue(
      new Promise<void>((resolve) => {
        finishReset = resolve;
      }),
    );

    const action = component.handleVoiceOverMagicTap();
    await Promise.resolve();

    expect(timer.resetWithoutEmit).toHaveBeenCalledOnceWith();
    expect(brewing.timerReset).toHaveBeenCalledOnceWith(undefined);
    expect(brewing.timerStartPressed).not.toHaveBeenCalled();
    finishReset();
    await action;
    expect(brewing.timerStartPressed).toHaveBeenCalledOnceWith(undefined);
  });

  it('also resets a timer with only milliseconds', async () => {
    timer.getMilliseconds.and.returnValue(250);

    await component.handleVoiceOverMagicTap();

    expect(timer.resetWithoutEmit).toHaveBeenCalledOnceWith();
    expect(brewing.timerReset).toHaveBeenCalledOnceWith(undefined);
    expect(brewing.timerStartPressed).toHaveBeenCalledOnceWith(undefined);
  });

  it('does not restart a running timer', async () => {
    timer.isTimerRunning.and.returnValue(true);

    await component.handleVoiceOverMagicTap();

    expect(timer.resetWithoutEmit).not.toHaveBeenCalled();
    expect(brewing.timerStartPressed).not.toHaveBeenCalled();
  });

  it('ignores repeated gestures while a start is pending', async () => {
    await Promise.all([
      component.handleVoiceOverMagicTap(),
      component.handleVoiceOverMagicTap(),
    ]);

    expect(brewing.timerStartPressed).toHaveBeenCalledTimes(1);
  });

  it('does not start behind another modal', async () => {
    modal.replaceChildren(document.createElement('div'));

    await component.handleVoiceOverMagicTap();

    expect(brewing.timerStartPressed).not.toHaveBeenCalled();
  });

  it('does not start behind an alert', async () => {
    const alert = document.createElement('div');
    spyOn(document, 'querySelectorAll').and.returnValue([alert] as any);

    await component.handleVoiceOverMagicTap();

    expect(brewing.timerStartPressed).not.toHaveBeenCalled();
  });

  it('does not start after leaving the brew-add view', async () => {
    const action = component.handleVoiceOverMagicTap();
    Object.assign(component, { magicTapActive: false });
    await action;

    expect(brewing.timerStartPressed).not.toHaveBeenCalled();
  });

  it('releases the busy guard when starting fails', async () => {
    const error = new Error('start failed');
    brewing.timerStartPressed.and.rejectWith(error);
    await expectAsync(component.handleVoiceOverMagicTap()).toBeRejectedWith(
      error,
    );
    brewing.timerStartPressed.and.resolveTo();

    await component.handleVoiceOverMagicTap();

    expect(brewing.timerStartPressed).toHaveBeenCalledTimes(2);
  });
});

describe('BrewAddComponent autoSaveDraft', () => {
  let component: BrewAddComponent;
  let brewStorage: jasmine.SpyObj<any>;
  let brewHelper: jasmine.SpyObj<any>;
  let uiToast: jasmine.SpyObj<any>;
  let uiLog: jasmine.SpyObj<any>;
  let uiHelper: jasmine.SpyObj<any>;
  let brewing: any;
  let storedByUuid: Map<string, Brew>;

  beforeEach(() => {
    storedByUuid = new Map<string, Brew>();
    brewStorage = jasmine.createSpyObj('uiBrewStorage', [
      'add',
      'update',
      'getEntryByUUID',
    ]);
    brewStorage.add.and.callFake(async (entry: Brew) => {
      const saved = new Brew();
      saved.initializeByObject(JSON.parse(JSON.stringify(entry)));
      saved.config.uuid = 'draft-uuid-1';
      saved.config.unix_timestamp = 1700000000;
      storedByUuid.set(saved.config.uuid, saved);
      return JSON.parse(JSON.stringify(saved));
    });
    brewStorage.update.and.callFake(async (entry: Brew) => {
      const saved = new Brew();
      saved.initializeByObject(JSON.parse(JSON.stringify(entry)));
      storedByUuid.set(saved.config.uuid, saved);
      return true;
    });
    brewStorage.getEntryByUUID.and.callFake((uuid: string) => {
      return storedByUuid.get(uuid) ?? null;
    });

    brewHelper = jasmine.createSpyObj('uiBrewHelper', [
      'cleanInvisibleBrewData',
    ]);
    uiToast = jasmine.createSpyObj('uiToast', ['showInfoToast']);
    uiLog = jasmine.createSpyObj('uiLog', ['log', 'error']);
    uiHelper = jasmine.createSpyObj('uiHelper', ['cloneData']);
    uiHelper.cloneData.and.callFake((val: any) =>
      JSON.parse(JSON.stringify(val)),
    );

    brewing = {
      brewBrewingGraphEl: {
        flow_profile_raw: {
          weight: [{ timestamp: '00:01', actual_weight: 10 }],
          pressureFlow: [],
          temperatureFlow: [],
        },
        reference_profile_raw: {
          weight: [],
          pressureFlow: [],
          temperatureFlow: [],
        },
      },
      saveFlowProfile: jasmine
        .createSpy('saveFlowProfile')
        .and.resolveTo('flow-profile-path.json'),
      customCreationDate: '2026-12-19T12:00:00.000Z',
    };

    const data = new Brew();
    data.brew_time = 28;
    data.brew_beverage_quantity = 36;

    component = Object.assign(Object.create(BrewAddComponent.prototype), {
      data,
      settings: { manage_parameters: { set_custom_brew_time: false } },
      uiBrewStorage: brewStorage,
      uiBrewHelper: brewHelper,
      uiToast,
      uiLog,
      uiHelper,
      uiPreparationStorage: {
        getByUUID: () => ({ use_custom_parameters: false }),
      },
      brewBrewing: brewing,
      hide_toast_message: false,
      autoSavedBrewUuid: undefined,
      autoSaveInFlight: undefined,
      isFinishing: false,
    });
  });

  it('adds brew and flow profile on first flow finish and updates same uuid on second', async () => {
    await component.autoSaveDraft();

    expect(brewStorage.add).toHaveBeenCalledTimes(1);
    expect(brewing.saveFlowProfile).toHaveBeenCalledOnceWith('draft-uuid-1');
    expect(storedByUuid.get('draft-uuid-1').flow_profile).toBe(
      'flow-profile-path.json',
    );
    expect(uiToast.showInfoToast).toHaveBeenCalledWith(
      'TOAST_BREW_ADDED_SUCCESSFULLY',
    );

    component.data.brew_time = 35;
    await component.autoSaveDraft();

    expect(brewStorage.add).toHaveBeenCalledTimes(1);
    expect(storedByUuid.get('draft-uuid-1').brew_time).toBe(35);
    expect(storedByUuid.get('draft-uuid-1').config.unix_timestamp).toBe(
      1700000000,
    );
  });

  it('skips auto-save when brew has no time and no flow data', async () => {
    component.data.brew_time = 0;
    brewing.brewBrewingGraphEl.flow_profile_raw.weight = [];

    await component.autoSaveDraft();

    expect(brewStorage.add).not.toHaveBeenCalled();
    expect(brewStorage.update).not.toHaveBeenCalled();
  });
});
