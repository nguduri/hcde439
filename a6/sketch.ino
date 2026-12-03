// A6: Talking to the Web — "Light Painter" firmware
// Inputs:  potentiometer on A0 (brush size), pushbutton on pin 2 (pen down)
// Output:  common-cathode RGB LED on PWM pins 9 (red), 10 (green), 11 (blue)
// Arduino -> web: sends "potValue,buttonState\n" about 33 times per second
// Web -> Arduino: receives "r,g,b\n" (each 0-255) and shows that color on the RGB LED

// the potentiometer's middle (wiper) leg is connected to analog pin A0
const int potPin = A0;
// one corner of the pushbutton is connected to digital pin 2
const int buttonPin = 2;
// the RGB LED's red leg (through a 220 ohm resistor) is on PWM pin 9
const int redPin = 9;
// the RGB LED's green leg (through a 220 ohm resistor) is on PWM pin 10
const int greenPin = 10;
// the RGB LED's blue leg (through a 220 ohm resistor) is on PWM pin 11
const int bluePin = 11;

// remembers the last time (in ms) we sent sensor data to the webpage
unsigned long lastSendTime = 0;
// how often (in ms) to send sensor data: 30 ms is about 33 messages per second
const unsigned long sendInterval = 30;

// runs once when the Arduino powers on or resets
void setup() {
  // start serial communication at 9600 baud (must match the baud rate in sketch.js)
  Serial.begin(9600);
  // only wait 50 ms for the rest of a number to arrive so parseInt() never stalls the loop for long
  Serial.setTimeout(50);
  // use the Arduino's built-in pull-up resistor: pin 2 reads HIGH when released, LOW when pressed
  pinMode(buttonPin, INPUT_PULLUP);
  // set the red LED pin as an output
  pinMode(redPin, OUTPUT);
  // set the green LED pin as an output
  pinMode(greenPin, OUTPUT);
  // set the blue LED pin as an output
  pinMode(bluePin, OUTPUT);
}

// runs over and over after setup() finishes
void loop() {
  // ---------- 1. LISTEN: color from the webpage ----------
  // check whether the webpage has sent any bytes
  if (Serial.available() > 0) {
    // read the first number in the message (red, 0-255)
    int r = Serial.parseInt();
    // read the second number in the message (green, 0-255)
    int g = Serial.parseInt();
    // read the third number in the message (blue, 0-255)
    int b = Serial.parseInt();
    // only use the values if the message ended with a newline, i.e. it arrived complete
    if (Serial.read() == '\n') {
      // set red brightness; constrain keeps it in analogWrite's 0-255 range
      analogWrite(redPin, constrain(r, 0, 255));
      // set green brightness
      analogWrite(greenPin, constrain(g, 0, 255));
      // set blue brightness
      analogWrite(bluePin, constrain(b, 0, 255));
    }
  }

  // ---------- 2. TALK: sensor data to the webpage ----------
  // only send if at least sendInterval ms have passed since the last send
  if (millis() - lastSendTime >= sendInterval) {
    // remember when we sent this message
    lastSendTime = millis();
    // read the pot: 10-bit ADC gives 0 (0 V) to 1023 (5 V); volts = reading * 5.0 / 1023
    int potValue = analogRead(potPin);
    // pull-up wiring means LOW = pressed, so turn that into 1 (pressed) or 0 (released)
    int buttonState = (digitalRead(buttonPin) == LOW) ? 1 : 0;
    // send the pot reading
    Serial.print(potValue);
    // send a comma to separate the two values
    Serial.print(",");
    // send the button state followed by a newline so the webpage knows the message is complete
    Serial.println(buttonState);
  }
}