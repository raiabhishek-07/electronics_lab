import * as Blockly from "blockly/core";
import * as En from "blockly/msg/en";
import "blockly/blocks";

export type PinCapabilityFilter = "digital" | "pwm" | "analog";
export type PinOptionsResolver = (capability: PinCapabilityFilter) => Array<[string, string]>;

let activePinOptionsResolver: PinOptionsResolver = (capability) => {
  if (capability === "analog") {
    return [
      ["A0", "A0"],
      ["A1", "A1"],
      ["A2", "A2"],
      ["A3", "A3"],
      ["A4", "A4"],
      ["A5", "A5"],
    ];
  }
  if (capability === "pwm") {
    return [
      ["D9 (PWM~)", "9"],
      ["D10 (PWM~)", "10"],
      ["D11 (PWM~)", "11"],
      ["D6 (PWM~)", "6"],
      ["D5 (PWM~)", "5"],
      ["D3 (PWM~)", "3"],
    ];
  }
  return [
    ["D13 (LED_BUILTIN)", "13"],
    ["D12", "12"],
    ["D11 (PWM~)", "11"],
    ["D10 (PWM~)", "10"],
    ["D9 (PWM~)", "9"],
    ["D8", "8"],
    ["D7", "7"],
    ["D6 (PWM~)", "6"],
    ["D5 (PWM~)", "5"],
    ["D4", "4"],
    ["D3 (PWM~)", "3"],
    ["D2", "2"],
    ["A0", "A0"],
  ];
};

export function setBlocklyPinOptionsResolver(resolver: PinOptionsResolver): void {
  activePinOptionsResolver = resolver;
}

let registered = false;

/**
 * Registers all Seko Labs hardware/Arduino Blockly block definitions once.
 * Uses a live `PinOptionsResolver` so dropdowns dynamically display wired parts.
 */
export function ensureArduinoBlocksRegistered(): void {
  if (registered) return;
  registered = true;
  Blockly.setLocale(En as unknown as { [key: string]: string });

  Blockly.Blocks["seko_setup_loop"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput().appendField("Arduino Program  ·  setup()");
      this.appendStatementInput("SETUP").setCheck(null);
      this.appendDummyInput().appendField("forever  ·  loop()");
      this.appendStatementInput("LOOP").setCheck(null);
      this.setColour(188);
      this.setTooltip("Main Arduino setup() runs once and loop() repeats continuously.");
      this.setDeletable(false);
    },
  };

  Blockly.Blocks["seko_pin_mode"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput()
        .appendField("pinMode pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("digital")),
          "PIN"
        )
        .appendField("as")
        .appendField(
          new Blockly.FieldDropdown([
            ["OUTPUT", "OUTPUT"],
            ["INPUT", "INPUT"],
            ["INPUT_PULLUP", "INPUT_PULLUP"],
          ]),
          "MODE"
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(210);
      this.setTooltip("Configure a microcontroller pin as OUTPUT, INPUT, or INPUT_PULLUP.");
    },
  };

  Blockly.Blocks["seko_digital_write"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput()
        .appendField("digitalWrite pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("digital")),
          "PIN"
        )
        .appendField("to")
        .appendField(
          new Blockly.FieldDropdown([
            ["HIGH (On)", "HIGH"],
            ["LOW (Off)", "LOW"],
          ]),
          "STATE"
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(210);
      this.setTooltip("Set a digital output pin HIGH or LOW.");
    },
  };

  Blockly.Blocks["seko_digital_read"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput()
        .appendField("digitalRead pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("digital")),
          "PIN"
        );
      this.setOutput(true, "Number");
      this.setColour(210);
      this.setTooltip("Read HIGH (1) or LOW (0) from a digital input pin.");
    },
  };

  Blockly.Blocks["seko_analog_write"] = {
    init(this: Blockly.Block) {
      this.appendValueInput("VALUE")
        .setCheck("Number")
        .appendField("analogWrite (PWM) pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("pwm")),
          "PIN"
        )
        .appendField("duty (0-255)");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(210);
      this.setTooltip("Output a PWM signal (0 to 255) on a PWM-capable pin.");
    },
  };

  Blockly.Blocks["seko_analog_read"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput()
        .appendField("analogRead pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("analog")),
          "PIN"
        );
      this.setOutput(true, "Number");
      this.setColour(210);
      this.setTooltip("Read analog voltage on ADC pin (0-1023 on Uno, 0-4095 on ESP32).");
    },
  };

  Blockly.Blocks["seko_delay"] = {
    init(this: Blockly.Block) {
      this.appendValueInput("MS").setCheck("Number").appendField("delay (ms)");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(42);
      this.setTooltip("Pause execution for a number of milliseconds.");
    },
  };

  Blockly.Blocks["seko_delay_us"] = {
    init(this: Blockly.Block) {
      this.appendValueInput("US").setCheck("Number").appendField("delayMicroseconds");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(42);
      this.setTooltip("Pause execution for microseconds.");
    },
  };

  Blockly.Blocks["seko_millis"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput().appendField("millis() elapsed ms");
      this.setOutput(true, "Number");
      this.setColour(42);
      this.setTooltip("Milliseconds since simulation/board started.");
    },
  };

  Blockly.Blocks["seko_serial_begin"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput()
        .appendField("Serial.begin baud")
        .appendField(
          new Blockly.FieldDropdown([
            ["9600", "9600"],
            ["115200", "115200"],
            ["57600", "57600"],
            ["38400", "38400"],
          ]),
          "BAUD"
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(155);
      this.setTooltip("Initialize hardware UART Serial communication.");
    },
  };

  Blockly.Blocks["seko_serial_print"] = {
    init(this: Blockly.Block) {
      this.appendValueInput("VALUE")
        .setCheck(null)
        .appendField(
          new Blockly.FieldDropdown([
            ["Serial.println", "println"],
            ["Serial.print", "print"],
          ]),
          "METHOD"
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(155);
      this.setTooltip("Print text or numeric values to the Serial Monitor.");
    },
  };

  Blockly.Blocks["seko_map_range"] = {
    init(this: Blockly.Block) {
      this.appendValueInput("VAL").setCheck("Number").appendField("map");
      this.appendValueInput("IN_LOW").setCheck("Number").appendField("from low");
      this.appendValueInput("IN_HIGH").setCheck("Number").appendField("high");
      this.appendValueInput("OUT_LOW").setCheck("Number").appendField("to low");
      this.appendValueInput("OUT_HIGH").setCheck("Number").appendField("high");
      this.setInputsInline(true);
      this.setOutput(true, "Number");
      this.setColour(230);
      this.setTooltip("Linearly re-map a number from one range to another.");
    },
  };

  Blockly.Blocks["seko_servo_write"] = {
    init(this: Blockly.Block) {
      this.appendValueInput("ANGLE")
        .setCheck("Number")
        .appendField("servo pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("pwm")),
          "PIN"
        )
        .appendField("angle (0-180°)");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(280);
      this.setTooltip("Rotate an SG90 Servo motor to 0–180 degrees.");
    },
  };

  Blockly.Blocks["seko_tone"] = {
    init(this: Blockly.Block) {
      this.appendValueInput("FREQ")
        .setCheck("Number")
        .appendField("tone pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("digital")),
          "PIN"
        )
        .appendField("freq (Hz)");
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(280);
      this.setTooltip("Play a frequency tone on a piezo buzzer.");
    },
  };

  Blockly.Blocks["seko_no_tone"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput()
        .appendField("noTone pin")
        .appendField(
          new Blockly.FieldDropdown(() => activePinOptionsResolver("digital")),
          "PIN"
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(280);
      this.setTooltip("Stop playing a tone on a piezo buzzer.");
    },
  };

  Blockly.Blocks["seko_serial_available"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput().appendField("Serial.available()");
      this.setOutput(true, "Number");
      this.setColour(155);
      this.setTooltip("Number of bytes available to read from Serial.");
    },
  };

  Blockly.Blocks["seko_serial_read"] = {
    init(this: Blockly.Block) {
      this.appendDummyInput().appendField("Serial.read()");
      this.setOutput(true, "Number");
      this.setColour(155);
      this.setTooltip("Read the next incoming byte from Serial.");
    },
  };
}
