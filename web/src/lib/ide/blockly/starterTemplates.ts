export type BlockStarterId = "blink" | "button_led" | "pot_dimmer";

export interface BlockStarterTemplate {
  id: BlockStarterId;
  label: string;
  description: string;
  stateJson: Record<string, unknown>;
}

export const BLOCK_STARTER_TEMPLATES: readonly BlockStarterTemplate[] = [
  {
    id: "blink",
    label: "LED Blink + Serial",
    description: "Toggle pin 13 every second and log state over Serial.",
    stateJson: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: "seko_setup_loop",
            x: 36,
            y: 32,
            inputs: {
              SETUP: {
                block: {
                  type: "seko_pin_mode",
                  fields: { PIN: "13", MODE: "OUTPUT" },
                  next: {
                    block: {
                      type: "seko_serial_begin",
                      fields: { BAUD: "9600" },
                      next: {
                        block: {
                          type: "seko_serial_print",
                          fields: { METHOD: "println" },
                          inputs: {
                            VALUE: { shadow: { type: "text", fields: { TEXT: "Blink started" } } },
                          },
                        },
                      },
                    },
                  },
                },
              },
              LOOP: {
                block: {
                  type: "seko_digital_write",
                  fields: { PIN: "13", STATE: "HIGH" },
                  next: {
                    block: {
                      type: "seko_serial_print",
                      fields: { METHOD: "println" },
                      inputs: {
                        VALUE: { shadow: { type: "text", fields: { TEXT: "LED ON" } } },
                      },
                      next: {
                        block: {
                          type: "seko_delay",
                          inputs: { MS: { shadow: { type: "math_number", fields: { NUM: 1000 } } } },
                          next: {
                            block: {
                              type: "seko_digital_write",
                              fields: { PIN: "13", STATE: "LOW" },
                              next: {
                                block: {
                                  type: "seko_delay",
                                  inputs: { MS: { shadow: { type: "math_number", fields: { NUM: 1000 } } } },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: "button_led",
    label: "Button Controlled LED",
    description: "Read pushbutton on D2 (INPUT_PULLUP) to light LED on D13.",
    stateJson: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: "seko_setup_loop",
            x: 36,
            y: 32,
            inputs: {
              SETUP: {
                block: {
                  type: "seko_pin_mode",
                  fields: { PIN: "13", MODE: "OUTPUT" },
                  next: {
                    block: {
                      type: "seko_pin_mode",
                      fields: { PIN: "2", MODE: "INPUT_PULLUP" },
                    },
                  },
                },
              },
              LOOP: {
                block: {
                  type: "controls_if",
                  extraState: { hasElse: true },
                  inputs: {
                    IF0: {
                      block: {
                        type: "logic_compare",
                        fields: { OP: "EQ" },
                        inputs: {
                          A: { block: { type: "seko_digital_read", fields: { PIN: "2" } } },
                          B: { shadow: { type: "math_number", fields: { NUM: 0 } } },
                        },
                      },
                    },
                    DO0: {
                      block: {
                        type: "seko_digital_write",
                        fields: { PIN: "13", STATE: "HIGH" },
                      },
                    },
                    ELSE: {
                      block: {
                        type: "seko_digital_write",
                        fields: { PIN: "13", STATE: "LOW" },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: "seko_delay",
                      inputs: { MS: { shadow: { type: "math_number", fields: { NUM: 30 } } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
  {
    id: "pot_dimmer",
    label: "Potentiometer PWM Dimmer",
    description: "Map analogRead(A0) into 0-255 PWM brightness on pin D9.",
    stateJson: {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: "seko_setup_loop",
            x: 36,
            y: 32,
            inputs: {
              SETUP: {
                block: {
                  type: "seko_pin_mode",
                  fields: { PIN: "9", MODE: "OUTPUT" },
                  next: {
                    block: {
                      type: "seko_serial_begin",
                      fields: { BAUD: "9600" },
                    },
                  },
                },
              },
              LOOP: {
                block: {
                  type: "seko_analog_write",
                  fields: { PIN: "9" },
                  inputs: {
                    VALUE: {
                      block: {
                        type: "seko_map_range",
                        inputs: {
                          VAL: { block: { type: "seko_analog_read", fields: { PIN: "A0" } } },
                          IN_LOW: { shadow: { type: "math_number", fields: { NUM: 0 } } },
                          IN_HIGH: { shadow: { type: "math_number", fields: { NUM: 1023 } } },
                          OUT_LOW: { shadow: { type: "math_number", fields: { NUM: 0 } } },
                          OUT_HIGH: { shadow: { type: "math_number", fields: { NUM: 255 } } },
                        },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: "seko_delay",
                      inputs: { MS: { shadow: { type: "math_number", fields: { NUM: 50 } } } },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    },
  },
];
