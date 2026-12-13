import { PeripheralData } from './ble.types';
import { Logger } from './common/logger';
import { TemperatureDevice } from './temperatureBluetoothDevice';

declare var ble: any;

export class Esp32Thermocouple extends TemperatureDevice {
  public static readonly DEVICE_NAME = 'ESP32_Thermocouple';
  public static readonly SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
  public static readonly CHAR_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26aa';

  private logger: Logger;

  constructor(data: PeripheralData) {
    super(data);
    this.logger = new Logger('Esp32Thermocouple');
    this.connect();
  }

  public static test(device: any): boolean {
    return (
      device?.name?.toLowerCase() ===
      Esp32Thermocouple.DEVICE_NAME.toLowerCase()
    );
  }

  public connect(): void {
    this.logger.log('Connecting to ESP32 Thermocouple...');
    ble.startNotification(
      this.device_id,
      Esp32Thermocouple.SERVICE_UUID,
      Esp32Thermocouple.CHAR_UUID,
      (buffer: ArrayBuffer) => {
        const dataView = new DataView(buffer);
        if (dataView.byteLength < 4) {
          return;
        }
        const temp = this.parseData(dataView);
        if (!Number.isFinite(temp)) {
          return;
        }
        this.setTemperature(temp, new Uint8Array(buffer));
      },
      (err: any) => {
        this.logger.log('Notification error: ' + JSON.stringify(err));
      },
    );
  }

  public disconnect(): void {
    this.logger.log('Disconnecting...');
    ble.stopNotification(
      this.device_id,
      Esp32Thermocouple.SERVICE_UUID,
      Esp32Thermocouple.CHAR_UUID,
      () => {},
      () => {},
    );
  }

  parseData(data: DataView): number {
    // Reads a 4-byte float in little-endian format
    return data.getFloat32(0, true);
  }
}
