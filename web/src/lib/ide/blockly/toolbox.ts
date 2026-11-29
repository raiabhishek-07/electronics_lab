import type * as Blockly from "blockly/core";

export const ARDUINO_BLOCKLY_TOOLBOX: Blockly.utils.toolbox.ToolboxInfo = {
  kind: "categoryToolbox",
  contents: [
    {
      kind: "category",
      name: "Program",
      colour: "188",
      contents: [{ kind: "block", type: "seko_setup_loop" }],
    },
    {
      kind: "category",
      name: "Pins & I/O",
      colour: "210",
      contents: [
        { kind: "block", type: "seko_pin_mode" },
        { kind: "block", type: "seko_digital_write" },
        { kind: "block", type: "seko_digital_read" },
        {
          kind: "block",
          type: "seko_analog_write",
          inputs: {
            VALUE: { shadow: { type: "math_number", fields: { NUM: 128 } } },
          },
        },
        { kind: "block", type: "seko_analog_read" },
      ],
    },
    {
      kind: "category",
      name: "Timing",
      colour: "42",
      contents: [
        {
          kind: "block",
          type: "seko_delay",
          inputs: {
            MS: { shadow: { type: "math_number", fields: { NUM: 500 } } },
          },
        },
        {
          kind: "block",
          type: "seko_delay_us",
          inputs: {
            US: { shadow: { type: "math_number", fields: { NUM: 100 } } },
          },
        },
        { kind: "block", type: "seko_millis" },
      ],
    },
    {
      kind: "category",
      name: "Serial",
      colour: "155",
      contents: [
        { kind: "block", type: "seko_serial_begin" },
        {
          kind: "block",
          type: "seko_serial_print",
          inputs: {
            VALUE: { shadow: { type: "text", fields: { TEXT: "Hello Seko Labs!" } } },
          },
        },
        { kind: "block", type: "seko_serial_available" },
        { kind: "block", type: "seko_serial_read" },
      ],
    },
    {
      kind: "category",
      name: "Actuators",
      colour: "280",
      contents: [
        {
          kind: "block",
          type: "seko_servo_write",
          inputs: {
            ANGLE: { shadow: { type: "math_number", fields: { NUM: 90 } } },
          },
        },
        {
          kind: "block",
          type: "seko_tone",
          inputs: {
            FREQ: { shadow: { type: "math_number", fields: { NUM: 440 } } },
          },
        },
        { kind: "block", type: "seko_no_tone" },
      ],
    },
    {
      kind: "category",
      name: "Logic",
      colour: "210",
      contents: [
        { kind: "block", type: "controls_if" },
        { kind: "block", type: "logic_compare" },
        { kind: "block", type: "logic_operation" },
        { kind: "block", type: "logic_negate" },
        { kind: "block", type: "logic_boolean" },
      ],
    },
    {
      kind: "category",
      name: "Loops",
      colour: "120",
      contents: [
        {
          kind: "block",
          type: "controls_repeat_ext",
          inputs: {
            TIMES: { shadow: { type: "math_number", fields: { NUM: 5 } } },
          },
        },
        { kind: "block", type: "controls_whileUntil" },
        {
          kind: "block",
          type: "controls_for",
          inputs: {
            FROM: { shadow: { type: "math_number", fields: { NUM: 0 } } },
            TO: { shadow: { type: "math_number", fields: { NUM: 10 } } },
            BY: { shadow: { type: "math_number", fields: { NUM: 1 } } },
          },
        },
      ],
    },
    {
      kind: "category",
      name: "Math & Map",
      colour: "230",
      contents: [
        { kind: "block", type: "math_number", fields: { NUM: 0 } },
        { kind: "block", type: "math_arithmetic" },
        {
          kind: "block",
          type: "seko_map_range",
          inputs: {
            IN_LOW: { shadow: { type: "math_number", fields: { NUM: 0 } } },
            IN_HIGH: { shadow: { type: "math_number", fields: { NUM: 1023 } } },
            OUT_LOW: { shadow: { type: "math_number", fields: { NUM: 0 } } },
            OUT_HIGH: { shadow: { type: "math_number", fields: { NUM: 255 } } },
          },
        },
      ],
    },
    {
      kind: "category",
      name: "Text",
      colour: "160",
      contents: [
        { kind: "block", type: "text" },
        { kind: "block", type: "text_join" },
      ],
    },
    {
      kind: "category",
      name: "Variables",
      colour: "330",
      custom: "VARIABLE",
    },
  ],
};
