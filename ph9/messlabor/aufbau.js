"use strict";

{
  const steps = [
    {
      instruction: "Stecke die Stativstange der Rolle in das Loch 2 cm vor dem rechten Schienenende.",
      part: "Rolle mit Stativstange",
      image: "Die blaue Rolle, ihre mittige Stativstange und die Steckverbindung sind eingekreist. Die Schiene ragt über die Tischkante.",
    },
    {
      instruction: "Schiebe zwei Reiter auf die Schiene, einen an den Anfang und einen ans Ende bei der Rolle.",
      part: "Reiter",
      image: "Die beiden Reiter sind eingekreist. Zwischen dem rechten Reiter und der Rolle bleibt ein Abstand.",
    },
    {
      instruction: "Drehe die Schraube am Reiter gegenüber der Rolle fest.",
      part: "Feststellschraube",
      image: "Ein gebogener Pfeil markiert die Schraube am linken Reiter. Der rechte Reiter bleibt verschiebbar.",
    },
    {
      instruction: "Stelle den roten Wagen so vor den festgeschraubten Reiter, dass er ihn berührt.",
      part: "Messwagen",
      image: "Der rote Wagen berührt mit seiner Hinterkante den festen Reiter. Der Wagen ist eingekreist.",
    },
    {
      instruction: "Verschiebe den zweiten Reiter so, dass seine Kante 70 cm von der Vorderkante des Wagens entfernt ist.",
      part: "Maßband",
      image: "Ein Maßpfeil zeigt die 70 cm von der rechten Kante des Wagens bis zur linken Kante des zweiten Reiters.",
    },
    {
      instruction: "Stecke den Lagerstift auf den Wagen.",
      part: "Lagerstift",
      image: "Der Lagerstift steht auf dem Wagen und ist eingekreist.",
    },
    {
      instruction: "Befestige die Schnur mit der roten Kugel am Lagerstift und führe sie über die Rolle. Die Kugel hängt über die Tischkante nach unten.",
      part: "Schnur mit roter Kugel",
      image: "Ein Pfeil zeigt auf die Schnurbefestigung am Lagerstift. Die Schnur läuft über die Rolle zur eingekreisten roten Kugel rechts unterhalb der Tischkante.",
    },
  ];

  const drawing = document.getElementById("setup-drawing");
  const ctx = drawing.getContext("2d");
  const partDrawing = document.getElementById("setup-part-drawing");
  const partContext = partDrawing.getContext("2d");
  const partName = document.getElementById("setup-part-name");
  const previous = document.getElementById("setup-prev");
  const next = document.getElementById("setup-next");
  const progress = document.getElementById("setup-progress");
  const instruction = document.getElementById("setup-step");
  const currentInstruction = instruction.firstElementChild;
  for (const step of steps) {
    const sizingText = currentInstruction.cloneNode(true);
    sizingText.className = "setup-step-sizing";
    sizingText.setAttribute("aria-hidden", "true");
    sizingText.firstElementChild.textContent = step.instruction;
    instruction.append(sizingText);
  }
  const ink = "#222";
  const blue = "#3775ba";
  const mark = "#9c390d";
  const railStart = 38;
  const railLength = 760;
  const pixelsPerCm = railLength / 100;
  const railEnd = railStart + railLength;
  const tableEdge = railEnd - 6 * pixelsPerCm;
  const pulley = railEnd - 2 * pixelsPerCm;
  const pulleyRadius = 19;
  const ropeHeight = 88;
  const ball = pulley + pulleyRadius;
  const leftRider = 44;
  const riderWidth = 32;
  const cartBack = leftRider + riderWidth;
  const cartWidth = 92;
  const cartFront = cartBack + cartWidth;
  const pin = cartBack + 55;
  let current = 0;

  function drawingTools(ctx) {
    function line(points, color = ink, width = 2) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      points.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    function box(x, y, width, height, fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, width, height);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);
    }

    function ellipse(x, y, rx, ry, stroke, fill, width = 2) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    return { line, box, ellipse };
  }

  const { line, box, ellipse } = drawingTools(ctx);

  function ring(x, y, rx, ry) {
    ellipse(x, y, rx, ry, mark, null, 3);
  }

  function rider(x, screwOnLeft = false, fastened = false) {
    box(x, 123, riderWidth, 24, "#fff");
    const edge = screwOnLeft ? x : x + riderWidth;
    const direction = screwOnLeft ? -1 : 1;
    const knob = edge + direction * (fastened ? 3 : 9);
    line([[edge, 131], [knob, 131]], ink, 4);
    box(screwOnLeft ? knob - 9 : knob, 124, 9, 14, blue);
    line([[x, 137], [x + riderWidth, 137]]);
  }

  function draw(step) {
    if (!ctx) return;
    ctx.clearRect(0, 0, 880, 300);
    ctx.lineJoin = "round";

    box(53, 190, 25, 86, "#eae3db");
    box(tableEdge - 51, 190, 25, 86, "#eae3db");
    box(25, 166, tableEdge - 25, 24, "#eae3db");
    ctx.fillStyle = ink;
    ctx.font = "bold 22px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Tisch", 412, 218);

    box(railStart, 144, railLength, 22, "#fff");
    for (let cm = 1; cm < 100; cm += 1) {
      const x = railStart + cm * pixelsPerCm;
      line([[x, 165], [x, cm % 5 === 0 ? 153 : 159]], ink, 1);
    }

    box(pulley - 5, ropeHeight + pulleyRadius, 10, 154 - ropeHeight - pulleyRadius, "#b8bec4");
    ellipse(pulley, ropeHeight + pulleyRadius, pulleyRadius, pulleyRadius, ink, blue);
    ellipse(pulley, ropeHeight + pulleyRadius, 4, 4, ink, "#777e85");
    line([[pulley - 9, 154], [pulley + 9, 154]]);

    const rightRider = step >= 4 ? cartFront + 70 * pixelsPerCm : 704;
    if (step >= 1) {
      rider(leftRider, true, step >= 2);
      rider(rightRider);
    }
    if (step >= 3) {
      ellipse(cartBack + 19, 130, 14, 14, ink, ink);
      ellipse(cartBack + 72, 130, 14, 14, ink, ink);
      box(cartBack, 113, cartWidth, 18, "#c52c30");
      ellipse(cartBack + 19, 130, 3, 3, ink, "#fff");
      ellipse(cartBack + 72, 130, 3, 3, ink, "#fff");
    }
    if (step >= 5) {
      box(pin - 6, 105, 12, 8, "#dce0e4");
      box(pin - 3, 83, 6, 22, "#f5f6f7");
    }

    switch (step) {
      case 0:
        ring(pulley, 121, 30, 43);
        break;
      case 1:
        ring(51, 133, 33, 24);
        ring(rightRider + 22, 132, 29, 23);
        break;
      case 2:
        ctx.beginPath();
        ctx.arc(36, 124, 18, 0, -0.94 * Math.PI, true);
        ctx.strokeStyle = mark;
        ctx.lineWidth = 3;
        ctx.stroke();
        line([[14, 110], [18, 121], [27, 115]], mark, 3);
        break;
      case 3:
        ring(cartBack + cartWidth / 2, 128, 54, 28);
        break;
      case 4:
        line([[cartFront, 107], [cartFront, 63]], mark);
        line([[rightRider, 117], [rightRider, 63]], mark);
        line([[cartFront, 72], [rightRider, 72]], mark, 3);
        line([[cartFront + 10, 66], [cartFront, 72], [cartFront + 10, 78]], mark, 3);
        line([[rightRider - 10, 66], [rightRider, 72], [rightRider - 10, 78]], mark, 3);
        ctx.fillStyle = mark;
        ctx.font = "bold 28px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("70 cm", (cartFront + rightRider) / 2, 60);
        break;
      case 5:
        ring(pin, 99, 22, 27);
        break;
      case 6:
        ctx.beginPath();
        ctx.moveTo(pin, ropeHeight);
        ctx.lineTo(pulley, ropeHeight);
        ctx.arc(pulley, ropeHeight + pulleyRadius, pulleyRadius, -Math.PI / 2, 0);
        ctx.lineTo(ball, 226);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.stroke();
        ellipse(ball, 242, 16, 16, ink, "#c52c30");
        ring(ball, 242, 26, 26);
        line([[pin + 43, 45], [pin + 8, 80]], mark, 3);
        line([[pin + 10, 69], [pin + 8, 80], [pin + 19, 78]], mark, 3);
        break;
    }
  }

  function drawPart(step) {
    if (!partContext) return;
    const { line, box, ellipse } = drawingTools(partContext);
    partContext.clearRect(0, 0, partDrawing.width, partDrawing.height);
    partContext.lineJoin = "round";

    switch (step) {
      case 0:
        box(75, 38, 10, 64, "#b8bec4");
        ellipse(80, 36, 24, 24, ink, blue);
        ellipse(80, 36, 5, 5, ink, "#777e85");
        break;
      case 1:
        line([[49, 79], [49, 64], [59, 64], [59, 44], [101, 44], [101, 64], [111, 64], [111, 79]], ink, 5);
        box(38, 61, 11, 16, blue);
        break;
      case 2:
        box(54, 51, 53, 10, "#b8bec4");
        for (let x = 68; x < 107; x += 6) {
          line([[x, 59], [x + 3, 53]], ink, 1);
        }
        box(43, 41, 18, 30, blue);
        break;
      case 3:
        ellipse(54, 68, 15, 15, ink, ink);
        ellipse(106, 68, 15, 15, ink, ink);
        box(35, 51, 90, 18, "#c52c30");
        ellipse(54, 68, 3, 3, ink, "#fff");
        ellipse(106, 68, 3, 3, ink, "#fff");
        break;
      case 4:
        box(67, 55, 74, 16, "#f7e5a5");
        for (let x = 83; x < 141; x += 7) {
          line([[x, 56], [x, 62]], ink, 1);
        }
        box(21, 33, 54, 46, "#c52c30");
        ellipse(47, 53, 10, 10, ink, "#dce0e4");
        break;
      case 5:
        box(69, 82, 22, 14, "#dce0e4");
        box(75, 15, 10, 67, "#f5f6f7");
        break;
      case 6:
        ellipse(67, 39, 30, 20, ink, null);
        ellipse(67, 39, 22, 13, ink, null);
        line([[97, 39], [110, 53], [110, 72]]);
        ellipse(110, 85, 13, 13, ink, "#c52c30");
        break;
    }
  }

  function showStep() {
    const step = steps[current];
    progress.textContent = `Schritt ${current + 1} von ${steps.length}`;
    currentInstruction.firstElementChild.textContent = step.instruction;
    drawing.setAttribute("aria-label", step.image);
    previous.disabled = current === 0;
    next.disabled = current === steps.length - 1;
    draw(current);
    partName.textContent = step.part;
    drawPart(current);
  }

  previous.addEventListener("click", () => {
    current -= 1;
    showStep();
    if (previous.disabled) next.focus();
  });
  next.addEventListener("click", () => {
    current += 1;
    showStep();
    if (next.disabled) previous.focus();
  });
  showStep();
}
