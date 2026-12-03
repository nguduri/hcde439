// A6: Talking to the Web — "Light Painter" p5.js sketch
// Mouse X picks the brush color (hue) -> that color is sent to the Arduino's RGB LED.
// Potentiometer sets brush size; holding the pushbutton puts the brush "down" to paint.
// Keys: C = clear canvas, S = save a PNG of your painting.

// the Web Serial port object from the p5.webserial library
let port;
// the on-page button used to connect/disconnect the Arduino
let connectBtn;
// latest potentiometer reading from the Arduino (0-1023)
let potValue = 0;
// whether the Arduino's pushbutton is currently held down
let buttonDown = false;
// an off-screen layer that keeps the paint strokes between frames
let paintLayer;
// the last color message sent to the Arduino (so we don't resend duplicates)
let lastMessage = "";
// the time (ms) we last sent a message to the Arduino
let lastSendTime = 0;

// p5 runs setup() once when the page loads
function setup() {
  // make an 800 x 500 pixel drawing area
  createCanvas(800, 500);
  // make a same-size off-screen layer to hold the painting
  paintLayer = createGraphics(width, height);
  // fill the painting layer with a dark gray background
  paintLayer.background(20);
  // create the serial port object
  port = createSerial();
  // get any ports this page was allowed to use before
  let usedPorts = usedSerialPorts();
  // if one exists, reconnect to it automatically at 9600 baud (same as the firmware)
  if (usedPorts.length > 0) {
    // open the previously used port
    port.open(usedPorts[0], 9600);
  }
  // create the connect button below the canvas
  connectBtn = createButton("Connect to Arduino");
  // run connectClicked() when the button is pressed
  connectBtn.mousePressed(connectClicked);
}

// p5 runs draw() over and over, about 60 times per second
function draw() {
  // ---------- 1. LISTEN: read sensor data from the Arduino ----------
  // read one line of text from the Arduino (empty string if none has arrived)
  let line = port.readUntil("\n");
  // only process it if something arrived
  if (line.length > 0) {
    // remove the newline/whitespace and split "512,1" into ["512", "1"]
    let parts = trim(line).split(",");
    // make sure we got exactly two values (ignore partial messages)
    if (parts.length === 2) {
      // store the pot reading as a number
      potValue = int(parts[0]);
      // the button is down when the Arduino sent "1"
      buttonDown = parts[1] === "1";
    }
  }

  // ---------- 2. CALCULATE brush size and color ----------
  // map the pot's 0-1023 range onto a brush diameter of 5-80 pixels
  let brushSize = map(potValue, 0, 1023, 5, 80);
  // keep the mouse position inside the canvas for the color calculation
  let x = constrain(mouseX, 0, width);
  // map the mouse's horizontal position (0 to 800 px) onto a hue (0 to 360 degrees)
  let hue = map(x, 0, width, 0, 360);
  // switch to HSB color mode so we can make a color from a hue
  colorMode(HSB, 360, 100, 100);
  // make a bright, saturated color with that hue
  let brushColor = color(hue, 90, 100);
  // switch back to normal RGB color mode for everything else
  colorMode(RGB, 255);

  // ---------- 3. PAINT if the Arduino button is held ----------
  // only paint while the physical button is pressed
  if (buttonDown) {
    // no outline on the paint dabs
    paintLayer.noStroke();
    // use the current brush color
    paintLayer.fill(brushColor);
    // draw a dab of paint at the mouse position with the pot-controlled size
    paintLayer.circle(mouseX, mouseY, brushSize);
  }

  // ---------- 4. DRAW the screen ----------
  // show the painting layer
  image(paintLayer, 0, 0);
  // the cursor ring uses the brush color as its outline
  stroke(brushColor);
  // the ring is thicker while painting so you can see the button works
  strokeWeight(buttonDown ? 4 : 2);
  // the ring is hollow
  noFill();
  // draw the cursor ring at the mouse, the same size as the brush
  circle(mouseX, mouseY, brushSize);
  // no outline for the text
  noStroke();
  // white text
  fill(255);
  // small text size
  textSize(14);
  // show the live Arduino values so you can see the data coming in
  text("pot: " + potValue + "   brush: " + round(brushSize) + "px   button: " + (buttonDown ? "PAINTING" : "up") + "   (C = clear, S = save)", 10, height - 12);

  // ---------- 5. TALK: send the brush color to the RGB LED ----------
  // full brightness while painting, 25% brightness while the pen is up
  let brightness = buttonDown ? 1.0 : 0.25;
  // red channel (0-255) of the brush color, scaled by brightness
  let r = round(brushColor.levels[0] * brightness);
  // green channel (0-255) of the brush color, scaled by brightness
  let g = round(brushColor.levels[1] * brightness);
  // blue channel (0-255) of the brush color, scaled by brightness
  let b = round(brushColor.levels[2] * brightness);
  // build the message the firmware expects, e.g. "255,40,0\n"
  let message = r + "," + g + "," + b + "\n";
  // send only if connected, the color changed, and 50 ms have passed (so we don't flood 9600 baud)
  if (port.opened() && message !== lastMessage && millis() - lastSendTime > 50) {
    // send the color to the Arduino
    port.write(message);
    // remember what we sent
    lastMessage = message;
    // remember when we sent it
    lastSendTime = millis();
  }

  // ---------- 6. keep the button label accurate ----------
  // say "Disconnect" when connected, "Connect" when not
  connectBtn.html(port.opened() ? "Disconnect" : "Connect to Arduino");
}

// runs when the connect/disconnect button on the page is clicked
function connectClicked() {
  // if no port is open yet...
  if (!port.opened()) {
    // ...ask the browser to show the port picker and open the chosen port at 9600 baud
    port.open(9600);
  // if a port is already open...
  } else {
    // ...close it
    port.close();
  }
}

// p5 runs keyPressed() whenever a key on the keyboard is pressed
function keyPressed() {
  // if the C key was pressed...
  if (key === "c" || key === "C") {
    // ...wipe the painting back to dark gray
    paintLayer.background(20);
  }
  // if the S key was pressed...
  if (key === "s" || key === "S") {
    // ...download the current canvas as a PNG (handy for your documentation)
    saveCanvas("light-painting", "png");
  }
}