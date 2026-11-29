export const systems = {
  water: {
    name: "Bewässerung", device: "Pumpe", code: "P",
    inputs: { T: "Erde trocken", W: "Tank gefüllt", M: "Manueller Start" },
    descriptions: [
      ["Die Erde ist feucht.", "Die Erde ist trocken."],
      ["Der Wassertank ist leer.", "Der Wassertank ist gefüllt."],
      ["Es gibt kein manuelles Startsignal.", "Jemand startet die Bewässerung manuell."]
    ],
    brief: "Unter den Tomaten bröselt die Erde schon zwischen den Fingern. Das Beet braucht Wasser. Manchmal startet die Gärtnerin die Bewässerung auch bei feuchter Erde manuell, etwa um frisch gesetzte Pflanzen anzugießen. Ein Blick in den Tank gehört in beiden Fällen dazu. Wenn er leer ist, würde die Pumpe trocken laufen und darf nicht gestartet werden.",
    expected: ([dry, tank, manual]) => Boolean(tank && (dry || manual))
  },
  air: {
    name: "Belüftung", device: "Lüftung", code: "L",
    inputs: { H: "Zu heiß", F: "Zu feucht", S: "Sturm" },
    descriptions: [
      ["Im Gewächshaus ist es nicht zu heiß.", "Im Gewächshaus ist es zu heiß."],
      ["Die Luft ist nicht zu feucht.", "Die Luft ist zu feucht."],
      ["Es gibt keinen Sturm.", "Draußen stürmt es."]
    ],
    brief: "An sonnigen Tagen staut sich die Hitze unter dem Glas. An anderen Tagen ist es kühl und die Scheiben beschlagen, weil die Luft im Gewächshaus zu feucht ist. Ein offenes Fenster hilft in beiden Situationen. Bei Sturm können Böen ein offenes Fenster beschädigen. Dann muss es geschlossen bleiben.",
    expected: ([hot, humid, storm]) => Boolean((hot || humid) && !storm)
  },
  light: {
    name: "Beleuchtung", device: "Lampe", code: "B",
    inputs: { D: "Zu dunkel", Z: "Zeit freigegeben", E: "Energiesparmodus" },
    descriptions: [
      ["Es ist hell genug.", "Es ist zu dunkel."],
      ["Die Beleuchtungszeit ist nicht freigegeben.", "Die Beleuchtungszeit ist freigegeben."],
      ["Der Energiesparmodus ist aus.", "Der Energiesparmodus ist an."]
    ],
    brief: "An einem trüben Nachmittag fällt so wenig Licht auf die Tomaten, dass die Lampe aushelfen soll. Die Zeitschaltuhr gibt dafür einen Zeitraum von 6 Uhr morgens bis 6 Uhr abends frei. Scheint in dieser Zeit doch genug Sonne durchs Dach, brauchen die Pflanzen kein zusätzliches Licht. Ist der Energiesparmodus eingeschaltet, bleibt die Lampe auch an einem dunklen Nachmittag aus.",
    expected: ([dark, allowed, saving]) => Boolean(dark && allowed && !saving)
  }
};

export const combinations = Array.from({ length: 8 }, (_, index) =>
  [4, 2, 1].map(bit => Number(Boolean(index & bit)))
);

export const extendedCombinations = combinations.flatMap(values => [[...values, 0], [...values, 1]]);

const extensions = {
  water: {
    letter: "R", label: "Reservetank gefüllt",
    descriptions: ["Der Reservetank ist leer.", "Der Reservetank ist gefüllt."],
    brief: "Heute ist der Haupttank leer, aber neben dem Beet steht ein gefüllter Reservetank, aus dem dieselbe Pumpe Wasser ziehen kann. Die Erde kann inzwischen trocken geworden sein. Die Gärtnerin kann die Bewässerung auch wie bisher manuell starten. Sind beide Tanks leer, würde die Pumpe trocken laufen und darf nicht gestartet werden.",
    expected: ([dry, tank, manual, reserve]) => Boolean((tank || reserve) && (dry || manual))
  },
  air: {
    letter: "B", label: "Blätter nass",
    descriptions: ["Die Blätter sind trocken.", "Die Blätter sind nass."],
    brief: "Am Morgen hängen noch Tropfen an den Tomatenblättern, obwohl es im Gewächshaus inzwischen weder zu heiß noch zu feucht ist. Durch das offene Fenster können die Blätter schneller trocknen. Auch bei Hitze oder zu feuchter Luft hilft frische Luft. Bei Sturm muss das Fenster vor den Böen geschützt bleiben und bleibt geschlossen.",
    expected: ([hot, humid, storm, wetLeaves]) => Boolean((hot || humid || wetLeaves) && !storm)
  },
  light: {
    letter: "N", label: "Nachbeleuchtung freigegeben",
    descriptions: ["Die Nachbeleuchtung ist nicht freigegeben.", "Die Nachbeleuchtung ist freigegeben."],
    brief: "Nach einem sehr trüben Tag ist die normale Beleuchtungszeit schon vorbei, doch die Tomaten haben wenig Licht bekommen. Die Gärtnerin kann dann noch eine kurze Nachbeleuchtung freigeben. Wird es vorher wieder hell genug, brauchen die Pflanzen die Lampe nicht. Im Energiesparmodus bleibt sie auch mit einer Freigabe aus.",
    expected: ([dark, allowed, saving, extraLight]) => Boolean(dark && (allowed || extraLight) && !saving)
  }
};

export const extendedSystems = Object.fromEntries(Object.entries(systems).map(([key, system]) => {
  const extension = extensions[key];
  return [key, {
    ...system,
    code: system.code + "+",
    inputs: { ...system.inputs, [extension.letter]: extension.label },
    descriptions: [...system.descriptions, extension.descriptions],
    brief: extension.brief,
    expected: extension.expected
  }];
}));

export function tableOutput(outputs, inputs) {
  return outputs[inputs.reduce((index, value) => index * 2 + value, 0)];
}

export function exportCode(system, source) {
  const ascii = { "∧": "&", "∨": "|", "¬": "!" };
  return system.code + ":" + ruleTokens(source).map(token => ascii[token] ?? token).join("");
}

export function importCode(system, source) {
  const parts = /^([PLB]\+?):(.{1,140})$/i.exec(source.trim());
  if (!parts) {
    throw new Error("Geben Sie den Kennbuchstaben, einen Doppelpunkt und den logischen Ausdruck ein.");
  }
  if (parts[1].toUpperCase() !== system.code) {
    throw new Error("Dieser Code gehört zu einer anderen Steuerung. Hier muss der Code mit " + system.code + ": beginnen.");
  }
  compileRule(parts[2], Object.keys(system.inputs));
  return ruleTokens(parts[2]).join("");
}

export const stages = [
  { day: 1, name: "Pflanzung", event: "Trockene Erde und ein frisch gefüllter Tank. Draußen ist es bewölkt.",
    water: [1, 1, 0], air: [0, 0, 0], light: [1, 1, 0] },
  { day: 12, name: "Anwachsen", event: "Nach einem trüben Tag steht feuchte Luft im Gewächshaus. Die Erde ist trocken und der Haupttank leer. Wasser ist im Reservetank. Die normale Beleuchtungszeit ist vorbei, die Nachbeleuchtung ist freigegeben.",
    baseEvent: "Nachts steht feuchte Luft im Gewächshaus. Die Erde ist trocken, der Haupttank ist leer und die normale Beleuchtungszeit ist vorbei.",
    extra: { water: 1, light: 1 },
    water: [1, 0, 0], air: [0, 1, 0], light: [1, 0, 0] },
  { day: 26, name: "Blüte", event: "Die Pflanzen blühen an einem heißen, sonnigen Tag.",
    water: [1, 1, 0], air: [1, 0, 0], light: [0, 1, 0] },
  { day: 39, name: "Fruchtansatz", event: "Ein Sturm zieht auf. Die Luft ist feucht und die Sonne verschwindet hinter Wolken.",
    water: [0, 1, 0], air: [0, 1, 1], light: [1, 1, 0] },
  { day: 54, name: "Reifung", event: "An einem trüben, windstillen Morgen sind die Blätter noch nass, obwohl die Luftfeuchtigkeit wieder im normalen Bereich liegt. Es wird manuell nachgegossen. Der Energiesparmodus ist aktiv.",
    baseEvent: "An einem trüben Tag wird manuell nachgegossen. Der Energiesparmodus ist aktiv.",
    extra: { air: 1 },
    water: [0, 1, 1], air: [0, 0, 0], light: [1, 1, 1] },
  { day: 70, name: "Ernte", event: "Bei trockenem Boden und warmem Wetter werden die reifen Tomaten geerntet.",
    water: [1, 1, 0], air: [1, 0, 0], light: [0, 1, 0] }
];

export function stageInputs(stage, key, extended) {
  return extended ? [...stage[key], stage.extra?.[key] ?? 0] : stage[key];
}

function ruleTokens(source) {
  const tokens = source.toUpperCase().match(/&&|\|\||[A-ZÄÖÜ]+|[^\s]/gu) ?? [];
  const symbols = { UND: "∧", ODER: "∨", NICHT: "¬", "&": "∧", "&&": "∧", "|": "∨", "||": "∨", "!": "¬" };
  return tokens.map(token => symbols[token] ?? token);
}

export function compileRule(source, variables) {
  const rule = ruleTokens(source);
  let cursor = 0;

  function take(token) {
    if (rule[cursor] !== token) return false;
    cursor += 1;
    return true;
  }

  function atom() {
    if (take("¬")) {
      const operand = atom();
      return values => !operand(values);
    }
    if (take("(")) {
      const nested = expression();
      if (!take(")")) throw new Error("Eine schließende Klammer fehlt.");
      return nested;
    }
    const variable = rule[cursor++];
    if (!variables.includes(variable)) {
      throw new Error(variable ? "Unerwartetes Zeichen oder Wort: " + variable : "Hier fehlt eine Eingangsvariable.");
    }
    return values => values[variable];
  }

  function conjunction() {
    let result = atom();
    while (take("∧")) {
      const left = result;
      const right = atom();
      result = values => left(values) && right(values);
    }
    return result;
  }

  function expression() {
    let result = conjunction();
    while (take("∨")) {
      const left = result;
      const right = conjunction();
      result = values => left(values) || right(values);
    }
    return result;
  }

  const evaluate = expression();
  if (cursor !== rule.length) throw new Error("Prüfen Sie die Klammern und Operatoren nach der ersten Teilregel.");
  return inputs => evaluate(Object.fromEntries(variables.map((variable, index) => [variable, Boolean(inputs[index])])));
}

export function seasonImpact(stage, outputs) {
  const [dry, tank, manual] = stage.water;
  const [hot, humid, storm] = stage.air;
  const [dark, allowed, saving] = stage.light;
  const waterAvailable = Boolean(tank || stage.extra?.water);
  const extraLight = Boolean(stage.extra?.light);
  const effects = [];
  if (dry && !(outputs.water && waterAvailable)) effects.push(["Trockenstress", [11, 7, 8]]);
  if (outputs.water && !waterAvailable) effects.push(["Die Pumpe läuft bei leeren Tanks", [0, 0, 0]]);
  if (outputs.water && waterAvailable && !dry && !manual) effects.push(["Zu viel Wasser im Beet", [4, 9, 12]]);
  if ((hot || humid) && !storm && !outputs.air) effects.push(["Hitzestau oder feuchte Luft", [7, 7, 11]]);
  if (storm && outputs.air) effects.push(["Sturm trifft die ungeschützten Pflanzen", [12, 5, 9]]);
  if (dark && (allowed || extraLight) && !saving && !outputs.light) effects.push(["Lichtmangel", allowed ? [10, 12, 4] : [5, 6, 2]]);
  if (outputs.light && (!(allowed || extraLight) || saving || !dark)) effects.push(["Unnötiger Energieverbrauch", [0, 0, 0]]);
  if (stage.extra?.air && (!outputs.air || storm)) effects.push(["Die Blätter bleiben nass", [2, 2, 7]]);
  return effects;
}
