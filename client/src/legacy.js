// Original Hexanvil page script, extracted verbatim from the static page
// (slug conversion-space) and wrapped so React can run it once after mount.
// It wires every control by id against the markup in pageHtml.ts.
import { passwordStrength } from "./cryptoTools.js";

export function initHexanvil() {
  if (window.__hexanvilInit) return;
  window.__hexanvilInit = true;
      "use strict";

      /* Factors are "how many base units in one of this unit".
         Linear categories convert as: value * f[from] / f[to]. */
      var CATS = [
        { id: "length", name: "Length", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 inch = 2.54 cm exactly · 1 foot = 30.48 cm · 1 mile = 1.609344 km · 1 nautical mile = 1,852 m · 1 AU ≈ 149.6 million km",
          defFrom: "m", defTo: "ft",
          units: [
            { id: "mm", name: "Millimetre", sym: "mm", f: 0.001 },
            { id: "cm", name: "Centimetre", sym: "cm", f: 0.01 },
            { id: "m", name: "Metre", sym: "m", f: 1 },
            { id: "km", name: "Kilometre", sym: "km", f: 1000 },
            { id: "in", name: "Inch", sym: "in", f: 0.0254 },
            { id: "ft", name: "Foot", sym: "ft", f: 0.3048 },
            { id: "yd", name: "Yard", sym: "yd", f: 0.9144 },
            { id: "mi", name: "Mile", sym: "mi", f: 1609.344 },
            { id: "nmi", name: "Nautical mile", sym: "nmi", f: 1852 },
            { id: "ly", name: "Light-year", sym: "ly", f: 9460730472580800 },
            { id: "au", name: "Astronomical unit", sym: "AU", f: 149597870700 }
          ] },
        { id: "mass", name: "Mass / Weight", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 pound = 0.45359237 kg exactly · 1 ounce = 28.3495 g · 1 stone = 14 lb = 6.35029 kg · 1 kg ≈ 2.20462 lb",
          defFrom: "kg", defTo: "lb",
          units: [
            { id: "mg", name: "Milligram", sym: "mg", f: 1e-6 },
            { id: "g", name: "Gram", sym: "g", f: 0.001 },
            { id: "kg", name: "Kilogram", sym: "kg", f: 1 },
            { id: "t", name: "Metric tonne", sym: "t", f: 1000 },
            { id: "oz", name: "Ounce (avoirdupois)", sym: "oz", f: 0.028349523125 },
            { id: "ozt", name: "Troy ounce", sym: "ozt", f: 0.0311034768 },
            { id: "lb", name: "Pound", sym: "lb", f: 0.45359237 },
            { id: "st", name: "Stone", sym: "st", f: 6.35029318 },
            { id: "uston", name: "US ton (short, 2,000 lb)", sym: "US ton", f: 907.18474 },
            { id: "impton", name: "Imperial ton (long, 2,240 lb)", sym: "imp ton", f: 1016.0469088 }
          ] },
        { id: "volume", name: "Volume", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 US gallon = 3.78541 L · 1 imperial gallon = 4.54609 L · 1 US cup = 236.588 mL · metric cup = 250 mL · US nutrition cup = 240 mL · 1 tbsp (US) = 3 tsp (US) = 14.7868 mL · metric tbsp = 15 mL, metric tsp = 5 mL",
          defFrom: "l", defTo: "usgal",
          units: [
            { id: "ml", name: "Millilitre", sym: "mL", f: 0.001 },
            { id: "l", name: "Litre", sym: "L", f: 1 },
            { id: "m3", name: "Cubic metre", sym: "m³", f: 1000 },
            { id: "usfloz", name: "US fluid ounce", sym: "US fl oz", f: 0.0295735295625 },
            { id: "uscup", name: "US cup", sym: "US cup", f: 0.2365882365 },
            { id: "cupmetric", name: "Metric cup", sym: "metric cup", f: 0.25 },
            { id: "cupnut", name: "US nutrition cup", sym: "US cup (nutrition)", f: 0.24 },
            { id: "uspt", name: "US pint", sym: "US pt", f: 0.473176473 },
            { id: "usqt", name: "US quart", sym: "US qt", f: 0.946352946 },
            { id: "usgal", name: "US gallon", sym: "US gal", f: 3.785411784 },
            { id: "impfloz", name: "Imperial fluid ounce", sym: "imp fl oz", f: 0.0284130625 },
            { id: "imppt", name: "Imperial pint", sym: "imp pt", f: 0.56826125 },
            { id: "impgal", name: "Imperial gallon", sym: "imp gal", f: 4.54609 },
            { id: "tspus", name: "Teaspoon (US)", sym: "tsp US", f: 0.00492892159375 },
            { id: "tspm", name: "Teaspoon (metric)", sym: "tsp", f: 0.005 },
            { id: "tbspus", name: "Tablespoon (US)", sym: "tbsp US", f: 0.01478676478125 },
            { id: "tbspm", name: "Tablespoon (metric)", sym: "tbsp", f: 0.015 }
          ] },
        { id: "temperature", name: "Temperature", type: "temp",
          equiv: "<strong>Common equivalents:</strong> 0 °C = 32 °F = 273.15 K · 100 °C = 212 °F · −40 °C = −40 °F · body temperature ≈ 37 °C = 98.6 °F",
          defFrom: "c", defTo: "f",
          units: [
            { id: "c", name: "Celsius", sym: "°C" },
            { id: "f", name: "Fahrenheit", sym: "°F" },
            { id: "k", name: "Kelvin", sym: "K" }
          ] },
        { id: "area", name: "Area", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 acre = 43,560 ft² = 4,046.86 m² · 1 hectare = 10,000 m² ≈ 2.471 acres · 1 mi² = 640 acres",
          defFrom: "m2", defTo: "ft2",
          units: [
            { id: "m2", name: "Square metre", sym: "m²", f: 1 },
            { id: "km2", name: "Square kilometre", sym: "km²", f: 1e6 },
            { id: "ha", name: "Hectare", sym: "ha", f: 10000 },
            { id: "acre", name: "Acre", sym: "acre", f: 4046.8564224 },
            { id: "ft2", name: "Square foot", sym: "ft²", f: 0.09290304 },
            { id: "yd2", name: "Square yard", sym: "yd²", f: 0.83612736 },
            { id: "mi2", name: "Square mile", sym: "mi²", f: 2589988.110336 }
          ] },
        { id: "speed", name: "Speed", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 mph = 1.609344 km/h · 1 knot = 1.852 km/h · 60 mph ≈ 96.6 km/h · Mach 1 = 340.29 m/s at ISA sea level (15 °C)",
          defFrom: "kmh", defTo: "mph",
          units: [
            { id: "ms", name: "Metres per second", sym: "m/s", f: 1 },
            { id: "kmh", name: "Kilometres per hour", sym: "km/h", f: 0.2777777777777778 },
            { id: "mph", name: "Miles per hour", sym: "mph", f: 0.44704 },
            { id: "kn", name: "Knot", sym: "kn", f: 0.5144444444444445 },
            { id: "fts", name: "Feet per second", sym: "ft/s", f: 0.3048 },
            { id: "mach", name: "Mach (ISA sea level, 15 °C)", sym: "Mach", f: 340.29 }
          ] },
        { id: "time", name: "Time", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 week = 168 hours · 1 day = 86,400 s · 1 year (Julian) = 365.25 days = 31,557,600 s",
          defFrom: "h", defTo: "min",
          units: [
            { id: "ms", name: "Millisecond", sym: "ms", f: 0.001 },
            { id: "s", name: "Second", sym: "s", f: 1 },
            { id: "min", name: "Minute", sym: "min", f: 60 },
            { id: "h", name: "Hour", sym: "h", f: 3600 },
            { id: "d", name: "Day", sym: "d", f: 86400 },
            { id: "wk", name: "Week", sym: "wk", f: 604800 },
            { id: "yr", name: "Year (Julian, 365.25 d)", sym: "yr", f: 31557600 }
          ] },
        { id: "pressure", name: "Pressure", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 atm = 101.325 kPa = 14.6959 psi = 760 torr · 1 bar = 100 kPa ≈ 14.5038 psi · car tyres ≈ 32 psi ≈ 2.2 bar · 1 torr = 101325/760 Pa exactly; 1 mmHg = 133.322387415 Pa — near the torr, but not identical",
          defFrom: "atm", defTo: "psi",
          units: [
            { id: "pa", name: "Pascal", sym: "Pa", f: 1 },
            { id: "kpa", name: "Kilopascal", sym: "kPa", f: 1000 },
            { id: "bar", name: "Bar", sym: "bar", f: 100000 },
            { id: "psi", name: "Pounds per sq. inch", sym: "psi", f: 6894.757293168361 },
            { id: "atm", name: "Atmosphere", sym: "atm", f: 101325 },
            { id: "torr", name: "Torr", sym: "Torr", f: 133.32236842105262 },
            { id: "mmhg", name: "Millimetre of mercury", sym: "mmHg", f: 133.322387415 }
          ] },
        { id: "energy", name: "Energy", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 kcal (food Calorie) = 4.184 kJ · 1 kWh = 3.6 MJ = 3,600 kJ · 1 BTU ≈ 1.055 kJ",
          defFrom: "kj", defTo: "kcal",
          units: [
            { id: "j", name: "Joule", sym: "J", f: 1 },
            { id: "kj", name: "Kilojoule", sym: "kJ", f: 1000 },
            { id: "cal", name: "Calorie (thermochemical)", sym: "cal", f: 4.184 },
            { id: "kcal", name: "Kilocalorie (food Calorie)", sym: "kcal", f: 4184 },
            { id: "kwh", name: "Kilowatt-hour", sym: "kWh", f: 3600000 },
            { id: "btu", name: "BTU (IT)", sym: "BTU (IT)", f: 1055.05585262 },
            { id: "ev", name: "Electronvolt", sym: "eV", f: 1.602176634e-19 }
          ] },
        { id: "power", name: "Power", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 hp = 745.7 W · 1 metric hp (PS) = 735.5 W · 1 kW ≈ 1.341 hp",
          defFrom: "kw", defTo: "hp",
          units: [
            { id: "w", name: "Watt", sym: "W", f: 1 },
            { id: "kw", name: "Kilowatt", sym: "kW", f: 1000 },
            { id: "mw", name: "Megawatt", sym: "MW", f: 1e6 },
            { id: "hp", name: "Horsepower (mechanical)", sym: "hp", f: 745.6998715822702 },
            { id: "ps", name: "Metric horsepower (PS)", sym: "PS", f: 735.49875 }
          ] },
        { id: "data", name: "Data Storage", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 byte = 8 bits · decimal KB/MB/GB step by 1,000 (SI) · binary KiB/MiB/GiB step by 1,024 (IEC) · 1 GiB ≈ 1.0737 GB",
          defFrom: "gb", defTo: "gib",
          units: [
            { id: "bit", name: "Bit", sym: "bit", f: 0.125 },
            { id: "byte", name: "Byte", sym: "B", f: 1 },
            { id: "kb", name: "Kilobyte (SI, 10³ B)", sym: "KB", f: 1000 },
            { id: "mb", name: "Megabyte (SI, 10⁶ B)", sym: "MB", f: 1e6 },
            { id: "gb", name: "Gigabyte (SI, 10⁹ B)", sym: "GB", f: 1e9 },
            { id: "tb", name: "Terabyte (SI, 10¹² B)", sym: "TB", f: 1e12 },
            { id: "pb", name: "Petabyte (SI, 10¹⁵ B)", sym: "PB", f: 1e15 },
            { id: "kib", name: "Kibibyte (IEC, 2¹⁰ B)", sym: "KiB", f: 1024 },
            { id: "mib", name: "Mebibyte (IEC, 2²⁰ B)", sym: "MiB", f: 1048576 },
            { id: "gib", name: "Gibibyte (IEC, 2³⁰ B)", sym: "GiB", f: 1073741824 },
            { id: "tib", name: "Tebibyte (IEC, 2⁴⁰ B)", sym: "TiB", f: 1099511627776 },
            { id: "pib", name: "Pebibyte (IEC, 2⁵⁰ B)", sym: "PiB", f: 1125899906842624 }
          ] },
        { id: "fuel", name: "Fuel Economy", type: "fuel",
          equiv: "<strong>Common equivalents:</strong> 30 mpg (US) = 7.84 L/100 km · 40 mpg (US) = 5.88 L/100 km · 10 L/100 km = 23.5 mpg (US) = 10 km/L · mpg (US) × L/100 km ≈ 235.215",
          defFrom: "mpgus", defTo: "l100",
          units: [
            { id: "mpgus", name: "Miles per US gallon", sym: "mpg (US)" },
            { id: "mpgimp", name: "Miles per imperial gallon", sym: "mpg (imp)" },
            { id: "l100", name: "Litres per 100 km", sym: "L/100 km" },
            { id: "kml", name: "Kilometres per litre", sym: "km/L" }
          ] },
        { id: "angle", name: "Angle", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 radian = 180/π ≈ 57.2958° · 1 turn = 360° = 2π rad = 400 gon · 1° = 60 arcminutes = 3,600 arcseconds",
          defFrom: "deg", defTo: "rad",
          units: [
            { id: "deg", name: "Degree", sym: "°", f: 1 },
            { id: "rad", name: "Radian", sym: "rad", f: 57.29577951308232 },
            { id: "gon", name: "Gradian", sym: "gon", f: 0.9 },
            { id: "arcmin", name: "Arcminute", sym: "′", f: 0.016666666666666666 },
            { id: "arcsec", name: "Arcsecond", sym: "″", f: 0.0002777777777777778 },
            { id: "turn", name: "Full turn", sym: "turn", f: 360 }
          ] },
        { id: "force", name: "Force", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 lbf = 4.44822 N · 1 kgf = 9.80665 N exactly (standard gravity) · 1 N = 100,000 dynes",
          defFrom: "n", defTo: "lbf",
          units: [
            { id: "n", name: "Newton", sym: "N", f: 1 },
            { id: "kn", name: "Kilonewton", sym: "kN", f: 1000 },
            { id: "lbf", name: "Pound-force", sym: "lbf", f: 4.4482216152605 },
            { id: "dyn", name: "Dyne", sym: "dyn", f: 1e-5 },
            { id: "kgf", name: "Kilogram-force", sym: "kgf", f: 9.80665 }
          ] },
        { id: "torque", name: "Torque", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 lb·ft = 1.35582 N·m · 1 lb·ft = 12 lb·in · 1 kgf·m = 9.80665 N·m",
          defFrom: "nm", defTo: "lbft",
          units: [
            { id: "nm", name: "Newton-metre", sym: "N·m", f: 1 },
            { id: "lbft", name: "Pound-foot", sym: "lb·ft", f: 1.3558179483314004 },
            { id: "lbin", name: "Pound-inch", sym: "lb·in", f: 0.1129848290276167 },
            { id: "kgm", name: "Kilogram-metre (kgf·m)", sym: "kgf·m", f: 9.80665 }
          ] },
        { id: "frequency", name: "Frequency", type: "linear",
          equiv: "<strong>Common equivalents:</strong> 1 RPM = 1/60 Hz · 60 Hz = 3,600 RPM · mains power is 50 Hz or 60 Hz depending on country",
          defFrom: "hz", defTo: "rpm",
          units: [
            { id: "hz", name: "Hertz", sym: "Hz", f: 1 },
            { id: "khz", name: "Kilohertz", sym: "kHz", f: 1000 },
            { id: "mhz", name: "Megahertz", sym: "MHz", f: 1e6 },
            { id: "ghz", name: "Gigahertz", sym: "GHz", f: 1e9 },
            { id: "rpm", name: "Revolutions per minute", sym: "RPM", f: 0.016666666666666666 }
          ] },
        { id: "density", name: "Density", type: "linear",
          equiv: "<strong>Common equivalents:</strong> water ≈ 1,000 kg/m³ = 1 g/cm³ ≈ 62.43 lb/ft³ · 1 g/cm³ = 1,000 kg/m³ · petrol ≈ 737 kg/m³",
          defFrom: "kgm3", defTo: "lbft3",
          units: [
            { id: "kgm3", name: "Kilograms per cubic metre", sym: "kg/m³", f: 1 },
            { id: "gcm3", name: "Grams per cubic centimetre", sym: "g/cm³", f: 1000 },
            { id: "lbft3", name: "Pounds per cubic foot", sym: "lb/ft³", f: 16.01846337396014 },
            { id: "lbgal", name: "Pounds per US gallon", sym: "lb/gal", f: 119.82642731689665 }
          ] }
      ];

      var state = { cat: CATS[0], from: null, to: null, sig: 8, lastEdited: "from" };

      var els = {
        cats: document.getElementById("cats"),
        catTitle: document.getElementById("catTitle"),
        unitCount: document.getElementById("unitCount"),
        fromUnit: document.getElementById("fromUnit"),
        toUnit: document.getElementById("toUnit"),
        fromVal: document.getElementById("fromVal"),
        toVal: document.getElementById("toVal"),
        fieldFrom: document.getElementById("fieldFrom"),
        fieldTo: document.getElementById("fieldTo"),
        swapBtn: document.getElementById("swapBtn"),
        formula: document.getElementById("formula"),
        exactVal: document.getElementById("exactVal"),
        copyBtn: document.getElementById("copyBtn"),
        equiv: document.getElementById("equiv"),
        allUnits: document.getElementById("allUnits"),
        allTitle: document.getElementById("allTitle"),
        cookPanel: document.getElementById("cookPanel"),
        precSeg: document.getElementById("precSeg")
      };

      function unitById(cat, id) {
        for (var i = 0; i < cat.units.length; i++) if (cat.units[i].id === id) return cat.units[i];
        return cat.units[0];
      }

      function toCelsius(v, id) {
        if (id === "c") return v;
        if (id === "f") return (v - 32) * 5 / 9;
        return v - 273.15; /* kelvin */
      }
      function fromCelsius(v, id) {
        if (id === "c") return v;
        if (id === "f") return v * 9 / 5 + 32;
        return v + 273.15;
      }
      /* Fuel economy pivots through km/L. L/100 km is reciprocal. */
      function toKmL(v, id) {
        if (id === "kml") return v;
        if (id === "mpgus") return v * (1.609344 / 3.785411784);
        if (id === "mpgimp") return v * (1.609344 / 4.54609);
        return 100 / v; /* l100 */
      }
      function fromKmL(v, id) {
        if (id === "kml") return v;
        if (id === "mpgus") return v / (1.609344 / 3.785411784);
        if (id === "mpgimp") return v / (1.609344 / 4.54609);
        return 100 / v;
      }

      function convert(v, fromId, toId) {
        if (fromId === toId) return v;
        var cat = state.cat;
        if (cat.type === "temp") return fromCelsius(toCelsius(v, fromId), toId);
        if (cat.type === "fuel") {
          if (v <= 0) return NaN;
          return fromKmL(toKmL(v, fromId), toId);
        }
        return v * unitById(cat, fromId).f / unitById(cat, toId).f;
      }

      function trimNum(s) {
        var ePos = s.indexOf("e");
        if (ePos !== -1) {
          var m = s.slice(0, ePos), e = s.slice(ePos);
          if (m.indexOf(".") !== -1) m = m.replace(/0+$/, "").replace(/\.$/, "");
          return m + e;
        }
        if (s.indexOf(".") !== -1) s = s.replace(/0+$/, "").replace(/\.$/, "");
        return s;
      }
      function fmt(v, sig) {
        if (v === null || v === undefined || isNaN(v)) return "";
        if (!isFinite(v)) return "∞";
        if (v === 0) return "0";
        if (sig === "full") return trimNum(v.toPrecision(15));
        return trimNum(v.toPrecision(sig));
      }
      function fmtFull(v) { return fmt(v, "full"); }

      function parseInput(str) {
        if (typeof str !== "string") return NaN;
        var t = str.replace(/,/g, "").trim();
        /* Plain decimal or scientific notation only: Number() would also take 0x10, Infinity or 0b101. */
        if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return NaN;
        var n = Number(t);
        return isNaN(n) ? NaN : n;
      }

      function buildCats() {
        els.cats.innerHTML = "";
        CATS.forEach(function (c) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "cat-btn";
          b.setAttribute("role", "tab");
          b.setAttribute("aria-selected", c.id === state.cat.id ? "true" : "false");
          b.innerHTML = "";
          b.appendChild(document.createTextNode(c.name));
          var n = document.createElement("span");
          n.className = "n";
          n.textContent = c.units.length + " units";
          b.appendChild(n);
          b.addEventListener("click", function () { selectCategory(c.id); });
          els.cats.appendChild(b);
        });
      }

      function fillSelect(sel, selectedId) {
        sel.innerHTML = "";
        state.cat.units.forEach(function (u) {
          var o = document.createElement("option");
          o.value = u.id;
          o.textContent = u.name + " (" + u.sym + ")";
          sel.appendChild(o);
        });
        sel.value = selectedId;
        if (sel.selectedIndex === -1 && sel.options.length) sel.selectedIndex = 0;
      }

      function selectCategory(id) {
        for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) state.cat = CATS[i];
        state.from = state.cat.defFrom;
        state.to = state.cat.defTo;
        state.lastEdited = "from";
        buildCats();
        els.catTitle.childNodes[0].textContent = state.cat.name + " ";
        els.unitCount.textContent = state.cat.units.length + " units";
        fillSelect(els.fromUnit, state.from);
        fillSelect(els.toUnit, state.to);
        state.from = els.fromUnit.value;
        state.to = els.toUnit.value;
        els.equiv.innerHTML = state.cat.equiv;
        els.cookPanel.hidden = state.cat.id !== "volume";
        if (parseInput(els.fromVal.value) !== parseInput(els.fromVal.value) || els.fromVal.value.trim() === "") els.fromVal.value = "1";
        update("from");
      }

      function update(source) {
        var fromU = unitById(state.cat, state.from);
        var toU = unitById(state.cat, state.to);
        var rawFrom = parseInput(els.fromVal.value);
        var rawTo = parseInput(els.toVal.value);

        var result = NaN, srcVal = NaN, srcUnit = fromU, dstUnit = toU;
        if (source === "from") {
          srcVal = rawFrom; result = isNaN(srcVal) ? NaN : convert(srcVal, state.from, state.to);
          els.toVal.value = fmt(result, state.sig);
        } else {
          srcVal = rawTo; srcUnit = toU; dstUnit = fromU;
          result = isNaN(srcVal) ? NaN : convert(srcVal, state.to, state.from);
          els.fromVal.value = fmt(result, state.sig);
        }
        els.fieldFrom.classList.toggle("active", state.lastEdited === "from");
        els.fieldTo.classList.toggle("active", state.lastEdited === "to");

        /* Formula: 1 from-unit in to-units */
        var one = convert(1, state.from, state.to);
        els.formula.textContent = isFinite(one)
          ? "1 " + fromU.name.toLowerCase() + " (" + fromU.sym + ") = " + fmt(one, 10) + " " + toU.sym
          : "—";

        /* Full-precision line shows the current conversion at full precision */
        if (isNaN(srcVal)) {
          els.exactVal.textContent = "—";
        } else if (state.cat.type === "temp" && toCelsius(srcVal, srcUnit.id) < -273.15 - 1e-9) {
          els.exactVal.textContent = "Below absolute zero — 0 K = −273.15 °C = −459.67 °F is the lowest possible temperature; no value can be lower";
        } else if (state.cat.type === "fuel" && srcVal <= 0) {
          els.exactVal.textContent = srcVal === 0
            ? "Not defined for 0 — fuel economy is a reciprocal measure"
            : "Not defined for negative values — fuel economy is always positive";
        } else if (isNaN(result) || !isFinite(result)) {
          els.exactVal.textContent = fmtFull(srcVal) + " " + srcUnit.sym + " has no finite equivalent in " + dstUnit.sym;
        } else {
          els.exactVal.textContent = fmtFull(srcVal) + " " + srcUnit.sym + " = " + fmtFull(result) + " " + dstUnit.sym;
        }

        renderAllUnits();
      }

      function renderAllUnits() {
        var srcId = state.lastEdited === "from" ? state.from : state.to;
        var srcVal = parseInput(state.lastEdited === "from" ? els.fromVal.value : els.toVal.value);
        /* Recompute from the canonical from-side value to avoid rounding drift */
        var baseVal = parseInput(els.fromVal.value);
        var baseId = state.from;
        if (isNaN(baseVal)) { baseVal = srcVal; baseId = srcId; }
        els.allTitle.textContent = isNaN(baseVal)
          ? "In every unit"
          : fmt(baseVal, state.sig) + " " + unitById(state.cat, baseId).sym + " in every " + state.cat.name.toLowerCase() + " unit";
        els.allUnits.innerHTML = "";
        state.cat.units.forEach(function (u) {
          var v = isNaN(baseVal) ? NaN : convert(baseVal, baseId, u.id);
          var li = document.createElement("li");
          var b = document.createElement("button");
          b.type = "button";
          b.className = "au-btn";
          var name = document.createElement("span");
          name.className = "uname";
          name.textContent = u.name;
          var val = document.createElement("span");
          val.className = "uval";
          val.textContent = isNaN(v) ? "—" : (state.cat.type === "temp" && u.id === "k" && v < -1e-9 ? "below 0 K" : fmt(v, state.sig));
          var sym = document.createElement("span");
          sym.className = "sym";
          sym.textContent = u.sym;
          val.appendChild(sym);
          b.appendChild(name);
          b.appendChild(val);
          b.addEventListener("click", function () {
            state.to = u.id;
            els.toUnit.value = u.id;
            state.lastEdited = "from";
            update("from");
          });
          li.appendChild(b);
          els.allUnits.appendChild(li);
        });
      }

      els.fromUnit.addEventListener("change", function () { state.from = els.fromUnit.value; update(state.lastEdited); });
      els.toUnit.addEventListener("change", function () { state.to = els.toUnit.value; update(state.lastEdited); });
      els.fromVal.addEventListener("input", function () { state.lastEdited = "from"; update("from"); });
      els.toVal.addEventListener("input", function () { state.lastEdited = "to"; update("to"); });

      els.swapBtn.addEventListener("click", function () {
        var t = state.from; state.from = state.to; state.to = t;
        els.fromUnit.value = state.from;
        els.toUnit.value = state.to;
        var tv = els.fromVal.value; els.fromVal.value = els.toVal.value; els.toVal.value = tv;
        state.lastEdited = "from";
        update("from");
      });

      els.precSeg.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-sig]");
        if (!b) return;
        var buttons = els.precSeg.querySelectorAll("button[data-sig]");
        buttons.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        state.sig = b.getAttribute("data-sig") === "full" ? "full" : parseInt(b.getAttribute("data-sig"), 10);
        update(state.lastEdited);
      });

      els.copyBtn.addEventListener("click", function () {
        var fromU = unitById(state.cat, state.from), toU = unitById(state.cat, state.to);
        var v = parseInput(els.fromVal.value);
        var r = isNaN(v) ? NaN : convert(v, state.from, state.to);
        var text = isNaN(r) ? "" : fmtFull(v) + " " + fromU.sym + " = " + fmtFull(r) + " " + toU.sym;
        if (!text) return;
        function done() { els.copyBtn.textContent = "Copied"; setTimeout(function () { els.copyBtn.textContent = "Copy result"; }, 1400); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, done);
        } else {
          var ta = document.createElement("textarea");
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); } catch (err) { /* clipboard unavailable */ }
          document.body.removeChild(ta); done();
        }
      });

      selectCategory("length");

      /* ================= Subnet calculator ================= */
      var sEls = {
        modeConv: document.getElementById("modeConv"),
        modeSubnet: document.getElementById("modeSubnet"),
        convView: document.getElementById("convView"),
        subnetView: document.getElementById("subnetView"),
        ipInput: document.getElementById("ipInput"),
        maskInput: document.getElementById("maskInput"),
        prefixNum: document.getElementById("prefixNum"),
        prefixRange: document.getElementById("prefixRange"),
        prefixRangeVal: document.getElementById("prefixRangeVal"),
        v4Err: document.getElementById("v4Err"),
        v4Out: document.getElementById("v4Out"),
        rNetwork: document.getElementById("rNetwork"),
        rBroadcast: document.getElementById("rBroadcast"),
        rMask: document.getElementById("rMask"),
        rWildcard: document.getElementById("rWildcard"),
        rFirst: document.getElementById("rFirst"),
        rLast: document.getElementById("rLast"),
        rTotal: document.getElementById("rTotal"),
        rUsable: document.getElementById("rUsable"),
        rClass: document.getElementById("rClass"),
        rType: document.getElementById("rType"),
        rNote: document.getElementById("rNote"),
        v4Binary: document.getElementById("v4Binary"),
        splitBase: document.getElementById("splitBase"),
        splitCount: document.getElementById("splitCount"),
        splitPrefix: document.getElementById("splitPrefix"),
        splitErr: document.getElementById("splitErr"),
        splitNote: document.getElementById("splitNote"),
        splitBody: document.getElementById("splitBody"),
        v6Input: document.getElementById("v6Input"),
        v6Prefix: document.getElementById("v6Prefix"),
        v6PrefixRange: document.getElementById("v6PrefixRange"),
        v6PrefixRangeVal: document.getElementById("v6PrefixRangeVal"),
        v6Err: document.getElementById("v6Err"),
        v6Out: document.getElementById("v6Out"),
        v6OutWrap: document.getElementById("v6OutWrap"),
        r6AddrComp: document.getElementById("r6AddrComp"),
        r6AddrExp: document.getElementById("r6AddrExp"),
        r6Network: document.getElementById("r6Network"),
        r6NetworkExp: document.getElementById("r6NetworkExp"),
        r6Prefix: document.getElementById("r6Prefix"),
        r6Total: document.getElementById("r6Total"),
        r6First: document.getElementById("r6First"),
        r6FirstExp: document.getElementById("r6FirstExp"),
        r6Last: document.getElementById("r6Last"),
        r6LastExp: document.getElementById("r6LastExp"),
        r6Type: document.getElementById("r6Type"),
        r6Sub64: document.getElementById("r6Sub64"),
        r6Rev: document.getElementById("r6Rev"),
        v6Blocks: document.getElementById("v6Blocks"),
        split6Base: document.getElementById("split6Base"),
        split6Count: document.getElementById("split6Count"),
        split6Prefix: document.getElementById("split6Prefix"),
        split6Err: document.getElementById("split6Err"),
        split6Note: document.getElementById("split6Note"),
        split6Body: document.getElementById("split6Body")
      };

      /* Crypto view elements (declared here; the panels live in the markup above) */
      var cEls = {
        modeCrypto: document.getElementById("modeCrypto"),
        cryptoView: document.getElementById("cryptoView")
      };
      if (cEls.modeCrypto) cEls.modeCrypto.addEventListener("click", function () { setMode("crypto"); });

      function setMode(mode) {
        sEls.convView.hidden = mode !== "conv";
        sEls.subnetView.hidden = mode !== "subnet";
        if (cEls.cryptoView) cEls.cryptoView.hidden = mode !== "crypto";
        sEls.modeConv.setAttribute("aria-selected", mode === "conv" ? "true" : "false");
        sEls.modeSubnet.setAttribute("aria-selected", mode === "subnet" ? "true" : "false");
        if (cEls.modeCrypto) cEls.modeCrypto.setAttribute("aria-selected", mode === "crypto" ? "true" : "false");
      }
      sEls.modeConv.addEventListener("click", function () { setMode("conv"); });
      sEls.modeSubnet.addEventListener("click", function () { setMode("subnet"); });

      function fmtInt(n) { return Math.round(n).toLocaleString("en-US"); }

      /* ---- IPv4 helpers (addresses carried as exact doubles, masked with >>> 0) ---- */
      function parseIPv4(str) {
        if (typeof str !== "string") return null;
        var parts = str.trim().split(".");
        if (parts.length !== 4) return null;
        var n = 0;
        for (var i = 0; i < 4; i++) {
          if (!/^\d{1,3}$/.test(parts[i])) return null;
          var v = parseInt(parts[i], 10);
          if (v > 255) return null;
          n = n * 256 + v;
        }
        return n;
      }
      function ipToStr(n) {
        n = ((n % 4294967296) + 4294967296) % 4294967296;
        return Math.floor(n / 16777216) + "." + (Math.floor(n / 65536) % 256) + "." + (Math.floor(n / 256) % 256) + "." + (n % 256);
      }
      function ipBinary(n) {
        var parts = [];
        for (var i = 3; i >= 0; i--) {
          var octet = Math.floor(n / Math.pow(256, i)) % 256;
          var s = octet.toString(2);
          while (s.length < 8) s = "0" + s;
          parts.push(s);
        }
        return parts.join(".");
      }
      function maskFromPrefix(p) { return p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0; }
      function prefixFromMask(m) {
        var inv = (~m) >>> 0;
        if ((inv & (inv + 1)) !== 0) return -1; /* host bits are not a clean run of 1s */
        var count = 0, x = m >>> 0;
        while (x) { count += x & 1; x >>>= 1; }
        return count;
      }
      function ipClass(first) {
        if (first < 128) return "A";
        if (first < 192) return "B";
        if (first < 224) return "C";
        if (first < 240) return "D — multicast";
        return "E — experimental";
      }
      function ipType(ip) {
        var a = Math.floor(ip / 16777216), b = Math.floor(ip / 65536) % 256;
        if (a === 127) return "Loopback (127.0.0.0/8)";
        if (a === 169 && b === 254) return "Link-local (169.254.0.0/16)";
        if (a === 10) return "Private — RFC 1918 (10.0.0.0/8)";
        if (a === 172 && b >= 16 && b <= 31) return "Private — RFC 1918 (172.16.0.0/12)";
        if (a === 192 && b === 168) return "Private — RFC 1918 (192.168.0.0/16)";
        if (a >= 224 && a < 240) return "Multicast (224.0.0.0/4)";
        if (ip === 0) return "Unspecified (0.0.0.0)";
        return "Public";
      }

      var v4 = { ip: 3232235786, prefix: 24 }; /* 192.168.1.10/24 */
      var splitPrefixState = 26;

      function showV4Err(msg) { sEls.v4Err.textContent = msg; sEls.v4Err.hidden = false; sEls.v4Out.hidden = true; }
      function clearV4Err() { sEls.v4Err.hidden = true; sEls.v4Out.hidden = false; }

      function render4(source) {
        clearV4Err();
        var ip = v4.ip, p = v4.prefix;
        var mask = maskFromPrefix(p);
        var net = (ip & mask) >>> 0;
        var wildcard = (~mask) >>> 0;
        var bc = (net | wildcard) >>> 0;
        var total = Math.pow(2, 32 - p);
        var first, last, usable, note = "";
        if (p === 32) {
          first = net; last = net; usable = 1;
          note = "/32 is a single host route — the address itself is the only host; there is no separate network or broadcast address.";
        } else if (p === 31) {
          first = net; last = bc; usable = 2;
          note = "/31 point-to-point link — both addresses are usable hosts per RFC 3021; the usual network/broadcast reservation does not apply.";
        } else {
          first = net + 1; last = bc - 1; usable = total - 2;
        }
        sEls.rNetwork.textContent = ipToStr(net) + "/" + p;
        sEls.rBroadcast.textContent = ipToStr(bc);
        sEls.rMask.textContent = ipToStr(mask);
        sEls.rWildcard.textContent = ipToStr(wildcard);
        sEls.rFirst.textContent = ipToStr(first);
        sEls.rLast.textContent = ipToStr(last);
        sEls.rTotal.textContent = fmtInt(total);
        sEls.rUsable.textContent = fmtInt(usable);
        sEls.rClass.textContent = ipClass(Math.floor(ip / 16777216));
        sEls.rType.textContent = ipType(ip);
        sEls.rNote.hidden = note === "";
        sEls.rNote.textContent = note;

        sEls.v4Binary.innerHTML = "";
        [["Address", ip], ["Mask", mask], ["Network", net]].forEach(function (row) {
          var line = document.createElement("div");
          line.className = "bin-row";
          var lab = document.createElement("span"); lab.className = "bin-lab"; lab.textContent = row[0];
          var bits = document.createElement("span"); bits.className = "bin-bits"; bits.textContent = ipBinary(row[1]);
          var dec = document.createElement("span"); dec.className = "bin-dec"; dec.textContent = ipToStr(row[1]);
          line.appendChild(lab); line.appendChild(bits); line.appendChild(dec);
          sEls.v4Binary.appendChild(line);
        });

        if (source !== "mask") sEls.maskInput.value = ipToStr(mask);
        sEls.prefixNum.value = p;
        sEls.prefixRange.value = p;
        sEls.prefixRangeVal.textContent = p;
        if ((source === "prefix" || source === "mask") && sEls.ipInput.value.indexOf("/") !== -1) {
          sEls.ipInput.value = ipToStr(ip) + "/" + p;
        }
        renderSplit(null);
      }

      function renderSplit(source) {
        var mask = maskFromPrefix(v4.prefix);
        var base = (v4.ip & mask) >>> 0;
        if (splitPrefixState < v4.prefix) splitPrefixState = v4.prefix;
        if (splitPrefixState > 32) splitPrefixState = 32;
        var sp = splitPrefixState;
        sEls.splitBase.textContent = ipToStr(base) + "/" + v4.prefix;
        sEls.splitPrefix.min = v4.prefix;
        var count = Math.pow(2, sp - v4.prefix);
        var size = Math.pow(2, 32 - sp);
        if (source !== "count") sEls.splitCount.value = count;
        if (source !== "prefix") sEls.splitPrefix.value = sp;
        var note = "";
        if (count > 256) note = "Showing the first 256 of " + fmtInt(count) + " subnets — the list is capped at 256 rows.";
        else if (count === 1) note = "The new prefix matches the base prefix, so the split is just the base network itself.";
        sEls.splitNote.textContent = note;
        var rows = Math.min(count, 256);
        sEls.splitBody.innerHTML = "";
        for (var i = 0; i < rows; i++) {
          var net = base + i * size;
          var bc = net + size - 1;
          var range, hosts;
          if (sp === 32) { range = ipToStr(net); hosts = "1"; }
          else if (sp === 31) { range = ipToStr(net) + " – " + ipToStr(bc); hosts = "2"; }
          else { range = ipToStr(net + 1) + " – " + ipToStr(bc - 1); hosts = fmtInt(size - 2); }
          var tr = document.createElement("tr");
          [[String(i + 1), "#"], [ipToStr(net) + "/" + sp, "Subnet"], [ipToStr(net), "Network"], [ipToStr(bc), "Broadcast"], [range, "Usable range"], [hosts, "Hosts"]].forEach(function (cell) {
            var td = document.createElement("td");
            td.setAttribute("data-label", cell[1]);
            td.textContent = cell[0];
            tr.appendChild(td);
          });
          sEls.splitBody.appendChild(tr);
        }
      }

      sEls.ipInput.addEventListener("input", function () {
        var raw = sEls.ipInput.value;
        var addrPart = raw, pfx = null;
        var slash = raw.indexOf("/");
        if (slash !== -1) {
          addrPart = raw.slice(0, slash);
          var ps = raw.slice(slash + 1).trim();
          if (/^\d{1,2}$/.test(ps) && parseInt(ps, 10) <= 32) pfx = parseInt(ps, 10);
          else { showV4Err("The prefix after the slash should be a number from 0 to 32, like 192.168.1.10/24."); return; }
        }
        var ip = parseIPv4(addrPart);
        if (ip === null) { showV4Err("That is not a valid IPv4 address — use four numbers from 0 to 255, like 192.168.1.10."); return; }
        v4.ip = ip;
        if (pfx !== null) v4.prefix = pfx;
        render4("ip");
      });

      sEls.maskInput.addEventListener("input", function () {
        var m = parseIPv4(sEls.maskInput.value);
        if (m === null) { showV4Err("That is not a valid subnet mask — use dotted form like 255.255.255.0."); return; }
        var p = prefixFromMask(m);
        if (p === -1) { showV4Err("That mask is not contiguous — a subnet mask is a run of 1 bits followed by 0 bits, like 255.255.255.0."); return; }
        v4.prefix = p;
        render4("mask");
      });

      function prefixFromControls(val) {
        var p = parseInt(val, 10);
        if (isNaN(p)) return;
        v4.prefix = Math.max(0, Math.min(32, p));
        render4("prefix");
      }
      sEls.prefixRange.addEventListener("input", function () { prefixFromControls(sEls.prefixRange.value); });
      sEls.prefixNum.addEventListener("input", function () { prefixFromControls(sEls.prefixNum.value); });

      sEls.splitCount.addEventListener("input", function () {
        var n = parseInt(sEls.splitCount.value, 10);
        if (isNaN(n) || n < 1) { sEls.splitErr.textContent = "Enter a subnet count of 1 or more."; sEls.splitErr.hidden = false; return; }
        var needed = Math.ceil(Math.log2(n) - 1e-9);
        if (v4.prefix + needed > 32) { sEls.splitErr.textContent = "That many subnets do not fit — a /32 is the smallest IPv4 subnet."; sEls.splitErr.hidden = false; return; }
        sEls.splitErr.hidden = true;
        splitPrefixState = v4.prefix + needed;
        renderSplit("count");
      });
      sEls.splitPrefix.addEventListener("input", function () {
        var p = parseInt(sEls.splitPrefix.value, 10);
        if (isNaN(p)) return;
        if (p < v4.prefix) { sEls.splitErr.textContent = "The new prefix must be /" + v4.prefix + " or longer — subnets are smaller than the base network."; sEls.splitErr.hidden = false; return; }
        if (p > 32) { sEls.splitErr.textContent = "The new prefix cannot be longer than /32."; sEls.splitErr.hidden = false; return; }
        sEls.splitErr.hidden = true;
        splitPrefixState = p;
        renderSplit("prefix");
      });

      /* ---- IPv6 (full calculator, BigInt math) ---- */
      function parseIPv6(str) {
        if (typeof str !== "string") return null;
        str = str.trim().toLowerCase();
        if (str === "" || str.indexOf(".") !== -1) return null;
        function side(s) {
          if (s === "") return [];
          var parts = s.split(":");
          var out = [];
          for (var i = 0; i < parts.length; i++) {
            if (!/^[0-9a-f]{1,4}$/.test(parts[i])) return null;
            out.push(parseInt(parts[i], 16));
          }
          return out;
        }
        var halves = str.split("::");
        if (halves.length > 2) return null;
        var groups;
        if (halves.length === 2) {
          var left = side(halves[0]), right = side(halves[1]);
          if (left === null || right === null) return null;
          if (left.length + right.length > 7) return null;
          groups = left.slice();
          for (var f = 0; f < 8 - left.length - right.length; f++) groups.push(0);
          groups = groups.concat(right);
        } else {
          groups = side(halves[0]);
          if (groups === null || groups.length !== 8) return null;
        }
        var n = 0n;
        for (var j = 0; j < 8; j++) n = (n << 16n) + BigInt(groups[j]);
        return n;
      }
      function formatIPv6(n) {
        var groups = [];
        var x = n;
        for (var i = 0; i < 8; i++) { groups.unshift(Number(x & 65535n)); x >>= 16n; }
        var bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
        for (var k = 0; k < 8; k++) {
          if (groups[k] === 0) {
            if (curStart === -1) curStart = k;
            curLen++;
            if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
          } else { curStart = -1; curLen = 0; }
        }
        var hex = [];
        for (var m = 0; m < 8; m++) hex.push(groups[m].toString(16));
        if (bestLen < 2) return hex.join(":");
        return hex.slice(0, bestStart).join(":") + "::" + hex.slice(bestStart + bestLen).join(":");
      }
      function bigFmt(n) { return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
      function bigSci(n) {
        var s = n.toString();
        if (s.length <= 18) return "";
        var mant = s.charAt(0) + "." + s.slice(1, 7);
        mant = mant.replace(/0+$/, "").replace(/\.$/, "");
        return " ≈ " + mant + " × 10^" + (s.length - 1);
      }
      function bigCountLabel(exp, total) {
        return "2^" + exp + " = " + bigFmt(total) + bigSci(total);
      }
      function groupsOf6(n) {
        var groups = [], x = n;
        for (var i = 0; i < 8; i++) { groups.unshift(Number(x & 65535n)); x >>= 16n; }
        return groups;
      }
      function expandIPv6(n) {
        return groupsOf6(n).map(function (g) { var s = g.toString(16); while (s.length < 4) s = "0" + s; return s; }).join(":");
      }
      function reverseDNS6(n) {
        var hex = expandIPv6(n).replace(/:/g, "");
        return hex.split("").reverse().join(".") + ".ip6.arpa";
      }
      function classifyIPv6(n) {
        if (n === 0n) return "Unspecified (::)";
        if (n === 1n) return "Loopback (::1)";
        if ((n >> 32n) === 0xffffn && (n >> 48n) === 0n) return "IPv4-mapped (::ffff:0:0/96)";
        if ((n >> 120n) === 0xffn) return "Multicast (ff00::/8)";
        if ((n >> 96n) === 0x20010db8n) return "Documentation (2001:db8::/32)";
        if ((n >> 80n) === 0x200100020000n) return "Benchmarking (2001:2::/48)";
        if ((n >> 96n) === 0x20010000n) return "Teredo (2001::/32)";
        if ((n >> 121n) === 126n) return "Unique local (fc00::/7)";
        if ((n >> 118n) === 1018n) return "Link-local (fe80::/10)";
        if ((n >> 125n) === 1n) return "Global unicast (2000::/3)";
        return "Global / other";
      }

      var v6 = { addr: parseIPv6("2001:db8::1"), prefix: 64 };
      var split6Bits = 2; /* extra prefix bits for the split: 2 bits = 4 subnets; kept when the base prefix changes */

      function showV6Err(msg) { sEls.v6Err.textContent = msg; sEls.v6Err.hidden = false; if (sEls.v6OutWrap) sEls.v6OutWrap.hidden = true; }
      function render6(source) {
        sEls.v6Err.hidden = true;
        if (sEls.v6OutWrap) sEls.v6OutWrap.hidden = false;
        var p = v6.prefix;
        var hb = BigInt(128 - p);
        var net = p === 0 ? 0n : (v6.addr >> hb) << hb;
        var total = 1n << hb;
        var last = net + total - 1n;
        sEls.r6AddrComp.textContent = formatIPv6(v6.addr);
        sEls.r6AddrExp.textContent = expandIPv6(v6.addr);
        sEls.r6Network.textContent = formatIPv6(net) + "/" + p;
        sEls.r6NetworkExp.textContent = expandIPv6(net);
        sEls.r6Prefix.textContent = "/" + p;
        sEls.r6Total.textContent = bigCountLabel(128 - p, total);
        sEls.r6First.textContent = formatIPv6(net);
        sEls.r6FirstExp.textContent = expandIPv6(net);
        sEls.r6Last.textContent = formatIPv6(last);
        sEls.r6LastExp.textContent = expandIPv6(last);
        sEls.r6Type.textContent = classifyIPv6(v6.addr);
        if (p <= 64) sEls.r6Sub64.textContent = bigCountLabel(64 - p, 1n << BigInt(64 - p));
        else sEls.r6Sub64.textContent = "— this network is smaller than a /64 (1 of " + bigFmt(1n << BigInt(p - 64)) + " of a /64)";
        sEls.r6Rev.textContent = reverseDNS6(v6.addr);
        /* Per-block hex/binary */
        sEls.v6Blocks.innerHTML = "";
        groupsOf6(v6.addr).forEach(function (g, idx) {
          var cell = document.createElement("div"); cell.className = "vb-cell";
          var lab = document.createElement("div"); lab.className = "vb-g"; lab.textContent = "Block " + (idx + 1);
          var hex = document.createElement("div"); hex.className = "vb-hex";
          var hs = g.toString(16); while (hs.length < 4) hs = "0" + hs; hex.textContent = hs;
          var bin = document.createElement("div"); bin.className = "vb-bin";
          var bs = g.toString(2); while (bs.length < 16) bs = "0" + bs; bin.textContent = bs.slice(0, 8) + " " + bs.slice(8);
          cell.appendChild(lab); cell.appendChild(hex); cell.appendChild(bin);
          sEls.v6Blocks.appendChild(cell);
        });
        if (source !== "prefix") { /* keep number in sync below regardless */ }
        sEls.v6Prefix.value = p;
        if (sEls.v6PrefixRange) sEls.v6PrefixRange.value = p;
        if (sEls.v6PrefixRangeVal) sEls.v6PrefixRangeVal.textContent = p;
        if ((source === "prefix") && sEls.v6Input.value.indexOf("/") !== -1) {
          sEls.v6Input.value = formatIPv6(v6.addr) + "/" + p;
        }
        renderSplit6(null);
      }

      function renderSplit6(source) {
        var p = v6.prefix;
        var hb = BigInt(128 - p);
        var base = p === 0 ? 0n : (v6.addr >> hb) << hb;
        var sp = Math.min(128, p + split6Bits);
        sEls.split6Base.textContent = formatIPv6(base) + "/" + p;
        sEls.split6Prefix.min = p;
        var expDiff = sp - p;
        var count = 1n << BigInt(expDiff);
        var size = 1n << BigInt(128 - sp);
        if (source !== "count") sEls.split6Count.value = count.toString();
        if (source !== "prefix") sEls.split6Prefix.value = sp;
        var note = "";
        if (count > 256n) note = "Showing the first 256 of " + bigFmt(count) + bigSci(count) + " subnets — the list is capped at 256 rows.";
        else if (count === 1n) note = "The new prefix matches the base prefix, so the split is just the base network itself.";
        else note = bigFmt(count) + " subnets of /" + sp + " — each holds " + bigCountLabel(128 - sp, size) + " addresses.";
        if (sp === 64 && p < 64) note += " Each subnet is a standard /64.";
        if (sp !== 64 && p <= 64 && sp > 64) note += "";
        sEls.split6Note.textContent = note;
        var rows = count > 256n ? 256 : Number(count);
        sEls.split6Body.innerHTML = "";
        for (var i = 0; i < rows; i++) {
          var net = base + BigInt(i) * size;
          var lst = net + size - 1n;
          var tr = document.createElement("tr");
          [[String(i + 1), "#"], [formatIPv6(net) + "/" + sp, "Subnet"], [formatIPv6(net), "Network"], [formatIPv6(net), "First address"], [formatIPv6(lst), "Last address"]].forEach(function (cell) {
            var td = document.createElement("td");
            td.setAttribute("data-label", cell[1]);
            td.textContent = cell[0];
            tr.appendChild(td);
          });
          sEls.split6Body.appendChild(tr);
        }
      }

      sEls.v6Input.addEventListener("input", function () {
        var raw = sEls.v6Input.value;
        var addrPart = raw, pfx = null;
        var slash = raw.indexOf("/");
        if (slash !== -1) {
          addrPart = raw.slice(0, slash);
          var ps = raw.slice(slash + 1).trim();
          if (/^\d{1,3}$/.test(ps) && parseInt(ps, 10) <= 128) pfx = parseInt(ps, 10);
          else { showV6Err("The prefix after the slash should be a number from 0 to 128, like 2001:db8::1/64."); return; }
        }
        var addr = parseIPv6(addrPart.trim());
        if (addr === null) { showV6Err("That is not a valid IPv6 address — use hex groups (0–9, a–f) separated by colons, with :: for a run of zero groups, like 2001:db8::1. Expanded form needs all 8 groups."); return; }
        v6.addr = addr;
        if (pfx !== null) v6.prefix = pfx;
        render6("ip");
      });
      function v6PrefixFromControls(val) {
        var p = parseInt(val, 10);
        if (isNaN(p)) return;
        v6.prefix = Math.max(0, Math.min(128, p));
        render6("prefix");
      }
      sEls.v6Prefix.addEventListener("input", function () { v6PrefixFromControls(sEls.v6Prefix.value); });
      if (sEls.v6PrefixRange) sEls.v6PrefixRange.addEventListener("input", function () { v6PrefixFromControls(sEls.v6PrefixRange.value); });

      sEls.split6Count.addEventListener("input", function () {
        var raw = sEls.split6Count.value.trim();
        if (!/^\d+$/.test(raw) || raw === "0") { sEls.split6Err.textContent = "Enter a subnet count of 1 or more."; sEls.split6Err.hidden = false; return; }
        var n;
        try { n = BigInt(raw); } catch (e) { sEls.split6Err.textContent = "Enter a subnet count of 1 or more."; sEls.split6Err.hidden = false; return; }
        if (n < 1n) { sEls.split6Err.textContent = "Enter a subnet count of 1 or more."; sEls.split6Err.hidden = false; return; }
        var needed = n === 1n ? 0 : (n - 1n).toString(2).length;
        if (v6.prefix + needed > 128) { sEls.split6Err.textContent = "That many subnets do not fit — a /128 is the smallest IPv6 subnet (a single address)."; sEls.split6Err.hidden = false; return; }
        sEls.split6Err.hidden = true;
        split6Bits = needed;
        renderSplit6("count");
      });
      sEls.split6Prefix.addEventListener("input", function () {
        var p = parseInt(sEls.split6Prefix.value, 10);
        if (isNaN(p)) return;
        if (p < v6.prefix) { sEls.split6Err.textContent = "The new prefix must be /" + v6.prefix + " or longer — subnets are smaller than the base network."; sEls.split6Err.hidden = false; return; }
        if (p > 128) { sEls.split6Err.textContent = "The new prefix cannot be longer than /128."; sEls.split6Err.hidden = false; return; }
        sEls.split6Err.hidden = true;
        split6Bits = p - v6.prefix;
        renderSplit6("prefix");
      });

      /* ================= Crypto & steganography ================= */
      var xEls = {};
      ["aesText","aesPass","aesPass2","aesOut","aesErr","aesEncBtn","aesDecBtn","aesCopyBtn",
       "pqPub","pqPriv","pqText","pqOut","pqErr","pqGenBtn","pqEncBtn","pqDecBtn","pqCopyBtn","pqPubCopy","pqPrivCopy",
       "pqKeyPass","pqLockBtn","pqLockNote","aesPassHint","pqKeyPassHint","stegPassHint",
       "toyText","toyPass","toyOut","toyErr","toyEncBtn","toyDecBtn","toyCopyBtn",
       "stegFile","stegMsg","stegPass","stegPassConfirm","stegCap","stegHideBtn","stegErr","stegOk","stegResult",
       "stegFile2","stegPass2","stegReadBtn","stegReadErr","stegOut","stegCopyBtn"
      ].forEach(function (id) { xEls[id] = document.getElementById(id); });

      function showErr(el, msg) { el.textContent = msg; el.hidden = !msg; }
      function copyText(text, btn, label) {
        if (!text) return;
        function done() { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = label; }, 1400); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
        else {
          var ta = document.createElement("textarea");
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); } catch (err) { /* clipboard unavailable */ }
          document.body.removeChild(ta); done();
        }
      }
      function b64encode(bytes) {
        var bin = "", i;
        for (i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(bin);
      }
      function b64decode(str) {
        var clean = String(str).replace(/\s+/g, "");
        if (clean === "" || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
        try {
          var bin = atob(clean), out = new Uint8Array(bin.length), i;
          for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
          return out;
        } catch (e) { return null; }
      }
      function concatBytes() {
        var total = 0, i, out, off = 0;
        for (i = 0; i < arguments.length; i++) total += arguments[i].length;
        out = new Uint8Array(total);
        for (i = 0; i < arguments.length; i++) { out.set(arguments[i], off); off += arguments[i].length; }
        return out;
      }
      var TE = new TextEncoder(), TD = new TextDecoder();
      function utf8DecodeStrict(bytes) { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }

      /* ---- Shared AES-256-GCM helpers ----
         Format v2 (current), see docs/CRYPTO-FORMAT.md:
           password blob, kdf 0x02 (Argon2id, new blobs):
             "HX" | 0x02 | type | 0x02 | memory KiB (u32 BE) | passes (u8) | lanes (u8) | salt(16) | iv(12) | ciphertext+tag
           password blob, kdf 0x01 (PBKDF2-HMAC-SHA256, read-only):
             "HX" | 0x02 | type | 0x01 | iterations (u32 BE) | salt(16) | iv(12) | ciphertext+tag
           The whole header (everything before the ciphertext) is bound as GCM additional data,
           so changing the version, type, KDF settings, salt or IV makes decryption fail.
         Format v1 (legacy, read-only): salt(16) | iv(12) | ciphertext, PBKDF2 210,000 iterations, no header. */
      var PBKDF2_ITERS = 600000;          /* OWASP Password Storage Cheat Sheet, PBKDF2-HMAC-SHA256 */
      var PBKDF2_ITERS_LEGACY = 210000;   /* v1 blobs */
      var PBKDF2_ITERS_MIN = 100000, PBKDF2_ITERS_MAX = 10000000; /* sanity bounds on a v2 header */
      var FMT_MAGIC0 = 0x48, FMT_MAGIC1 = 0x58, FMT_V2 = 0x02; /* "HX", version 2 */
      var TYPE_TEXT = 0x01, TYPE_KEY = 0x02, TYPE_STEG = 0x03, TYPE_KEM = 0x10;
      var KDF_PBKDF2_SHA256 = 0x01, KDF_ARGON2ID = 0x02;
      var PW_HEADER_LEN_PBKDF2 = 2 + 1 + 1 + 1 + 4 + 16 + 12;          /* 37 */
      var PW_HEADER_LEN = 2 + 1 + 1 + 1 + 4 + 1 + 1 + 16 + 12;         /* 39, Argon2id */
      /* Argon2id settings for new blobs: 64 MiB, 3 passes, 1 lane (RFC 9106 section 4 / OWASP) */
      var ARGON_M = 65536, ARGON_T = 3, ARGON_P = 1;
      /* sanity bounds when reading a header, so a crafted blob cannot ask for gigabytes */
      var ARGON_M_MIN = 8192, ARGON_M_MAX = 131072, ARGON_T_MAX = 4, ARGON_P_MAX = 4; /* up to 128 MiB, 4 passes: twice what this page writes */
      var TYPE_XWING = 0x11;
      function libs() { return (typeof globalThis !== "undefined" && globalThis.HEXANVIL_LIBS) || null; }
      function deriveKeyArgon2id(password, salt, m, t, p) {
        var L = libs();
        if (!L || !L.argon2idAsync) return Promise.reject(new Error("argon2 unavailable"));
        return L.argon2idAsync(TE.encode(password), salt, { m: m, t: t, p: p, dkLen: 32, asyncTick: 10, maxmem: 2 ** 31 }).then(function (raw) {
          return crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]).then(function (k) { raw.fill(0); return k; });
        });
      }
      function deriveKeyFromPassword(password, salt, iterations) {
        return crypto.subtle.importKey("raw", TE.encode(password), "PBKDF2", false, ["deriveKey"]).then(function (base) {
          return crypto.subtle.deriveKey(
            { name: "PBKDF2", salt: salt, iterations: iterations || PBKDF2_ITERS, hash: "SHA-256" },
            base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        });
      }
      function aesGcmEncrypt(key, plaintext, aad, iv) {
        iv = iv || crypto.getRandomValues(new Uint8Array(12));
        var params = { name: "AES-GCM", iv: iv };
        if (aad) params.additionalData = aad;
        return crypto.subtle.encrypt(params, key, plaintext).then(function (ct) {
          return { iv: iv, ct: new Uint8Array(ct) };
        });
      }
      function aesGcmDecrypt(key, iv, ct, aad) {
        var params = { name: "AES-GCM", iv: iv };
        if (aad) params.additionalData = aad;
        return crypto.subtle.decrypt(params, key, ct);
      }
      function isV2(blob, type) {
        return !!blob && blob.length >= 4 && blob[0] === FMT_MAGIC0 && blob[1] === FMT_MAGIC1 && blob[2] === FMT_V2 && blob[3] === type;
      }
      function importRawAesKey(raw) {
        return crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      }
      /* Password-sealed payload, format v2 with Argon2id (see the header comment above). */
      function sealWithPassword(password, dataBytes, type) {
        var salt = crypto.getRandomValues(new Uint8Array(16));
        var iv = crypto.getRandomValues(new Uint8Array(12));
        var header = new Uint8Array(PW_HEADER_LEN);
        header[0] = FMT_MAGIC0; header[1] = FMT_MAGIC1; header[2] = FMT_V2; header[3] = type || TYPE_TEXT; header[4] = KDF_ARGON2ID;
        header[5] = (ARGON_M >>> 24) & 255; header[6] = (ARGON_M >>> 16) & 255; header[7] = (ARGON_M >>> 8) & 255; header[8] = ARGON_M & 255;
        header[9] = ARGON_T; header[10] = ARGON_P;
        header.set(salt, 11); header.set(iv, 27);
        return deriveKeyArgon2id(password, salt, ARGON_M, ARGON_T, ARGON_P).then(function (key) {
          return aesGcmEncrypt(key, dataBytes, header, iv);
        }).then(function (r) {
          return concatBytes(header, r.ct);
        });
      }
      /* Opens a v2 blob of the expected type; anything else is read as a v1 (legacy) blob,
         unless allowLegacy is false. */
      function openWithPassword(password, blob, type, allowLegacy) {
        if (!blob) return Promise.reject(new Error("empty"));
        if (isV2(blob, type || TYPE_TEXT)) {
          var u32 = ((blob[5] << 24) | (blob[6] << 16) | (blob[7] << 8) | blob[8]) >>> 0;
          if (blob[4] === KDF_ARGON2ID) {
            if (blob.length < PW_HEADER_LEN + 16) return Promise.reject(new Error("bad header"));
            var am = u32, at = blob[9], ap = blob[10];
            if (am < ARGON_M_MIN || am > ARGON_M_MAX || at < 1 || at > ARGON_T_MAX || ap < 1 || ap > ARGON_P_MAX || am < 8 * ap) return Promise.reject(new Error("bad argon2 settings"));
            var aHeader = blob.subarray(0, PW_HEADER_LEN), aSalt = blob.subarray(11, 27), aIv = blob.subarray(27, 39), aCt = blob.subarray(PW_HEADER_LEN);
            return deriveKeyArgon2id(password, aSalt, am, at, ap).then(function (key) {
              return aesGcmDecrypt(key, aIv, aCt, aHeader);
            }).then(function (pt) { return new Uint8Array(pt); });
          }
          if (blob[4] !== KDF_PBKDF2_SHA256 || blob.length < PW_HEADER_LEN_PBKDF2 + 16) return Promise.reject(new Error("bad header"));
          if (u32 < PBKDF2_ITERS_MIN || u32 > PBKDF2_ITERS_MAX) return Promise.reject(new Error("bad iterations"));
          var header = blob.subarray(0, PW_HEADER_LEN_PBKDF2), salt = blob.subarray(9, 25), iv = blob.subarray(25, 37), ct = blob.subarray(PW_HEADER_LEN_PBKDF2);
          return deriveKeyFromPassword(password, salt, u32).then(function (key) {
            return aesGcmDecrypt(key, iv, ct, header);
          }).then(function (pt) { return new Uint8Array(pt); });
        }
        if (allowLegacy === false || blob.length < 16 + 12 + 16) return Promise.reject(new Error("not this format"));
        var lsalt = blob.subarray(0, 16), liv = blob.subarray(16, 28), lct = blob.subarray(28);
        return deriveKeyFromPassword(password, lsalt, PBKDF2_ITERS_LEGACY).then(function (key) {
          return aesGcmDecrypt(key, liv, lct);
        }).then(function (pt) { return new Uint8Array(pt); });
      }
      /* ML-KEM-768 sealing, format v2: "HX" | 0x02 | 0x10 | KEM ciphertext(1088) | iv(12) | AES-256-GCM ciphertext+tag.
         AES key = HKDF-SHA256(ikm = ML-KEM shared secret, salt = empty, info = KEM_INFO);
         additional data = header(4) | KEM ciphertext. */
      var KEM_INFO = TE.encode("hexanvil/v2 ML-KEM-768 HKDF-SHA256 AES-256-GCM");
      var XWING_INFO = TE.encode("hexanvil/v2 X-Wing HKDF-SHA256 AES-256-GCM");
      var XWING_PK_LEN = 1216, XWING_SK_LEN = 32, XWING_CT_LEN = 1120;
      function kemAesKey(sharedSecret, info) {
        return crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveKey"]).then(function (base) {
          return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: info || KEM_INFO },
            base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        });
      }
      /* Rough strength estimate from cryptoTools.js (passwordStrength). Weak is under 40 bits, fair under 60. */
      function weakPasswordNote(pw) {
        if (!pw) return "";
        var st = passwordStrength(pw);
        if (st.level === "weak") return "Weak password (rough estimate: about " + st.bits + " bits). Anyone who gets the encrypted result can keep guessing offline, so use a passphrase of four or more random words, or the password generator on the Passwords tab.";
        if (st.level === "fair") return "Fair password (rough estimate: about " + st.bits + " bits). A longer passphrase would be much harder to guess.";
        return "";
      }
      /* Before encrypting with a weak password, ask once: the first press explains, a second press with the same password goes ahead. */
      function weakPasswordGate(btn, pw, label) {
        var st = passwordStrength(pw);
        if (st.level !== "weak" || btn.dataset.weakOk === pw) return "";
        btn.dataset.weakOk = pw;
        return "This password is weak (rough estimate: about " + st.bits + " bits) and could be guessed. Press " + label + " again to use it anyway, or pick a stronger one.";
      }

      /* ---- 1) Password encryption panel ---- */
      xEls.aesEncBtn.addEventListener("click", function () {
        showErr(xEls.aesErr, "");
        var text = xEls.aesText.value, pw = xEls.aesPass.value;
        if (text === "") { showErr(xEls.aesErr, "Type the text to encrypt first."); return; }
        if (pw === "") { showErr(xEls.aesErr, "Enter a password — the encryption key is derived from it."); return; }
        if (xEls.aesPass2 && xEls.aesPass2.value !== pw) { showErr(xEls.aesErr, "The two passwords do not match. Type the same password in both boxes, because a typo would make the text impossible to decrypt."); return; }
        var gate = weakPasswordGate(xEls.aesEncBtn, pw, "Encrypt");
        if (gate) { showErr(xEls.aesErr, gate); return; }
        sealWithPassword(pw, TE.encode(text), TYPE_TEXT).then(function (blob) {
          xEls.aesOut.value = b64encode(blob);
        }).catch(function () {
          showErr(xEls.aesErr, "Encryption failed in this browser.");
        });
      });
      xEls.aesDecBtn.addEventListener("click", function () {
        showErr(xEls.aesErr, "");
        var blob = b64decode(xEls.aesText.value), pw = xEls.aesPass.value;
        if (!blob) { showErr(xEls.aesErr, "Paste an encrypted blob (base64) into the Text box first."); return; }
        if (pw === "") { showErr(xEls.aesErr, "Enter the password the blob was encrypted with."); return; }
        openWithPassword(pw, blob, TYPE_TEXT).then(function (pt) {
          try { xEls.aesOut.value = utf8DecodeStrict(pt); }
          catch (e) { showErr(xEls.aesErr, "Decrypted, but the result is not readable text — this blob was not made by this tool."); }
        }).catch(function () {
          showErr(xEls.aesErr, "Could not decrypt — wrong password, or the blob is incomplete or corrupted.");
        });
      });
      xEls.aesCopyBtn.addEventListener("click", function () { copyText(xEls.aesOut.value, xEls.aesCopyBtn, "Copy output"); });

      /* ---- 2) ML-KEM-768 panel ---- */
      var PQ_KEM_CT_LEN = 1088; /* ML-KEM-768 ciphertext size, FIPS 203 */
      function pqAvailable() { return typeof window.MLKEM768 !== "undefined" && window.MLKEM768 && !!libs() && !!libs().xwing; }
      if (!pqAvailable()) {
        showErr(xEls.pqErr, "The post-quantum libraries bundled with this page did not load, so post-quantum sealing is unavailable here. Nothing has been substituted in its place — the password encryption above still works.");
        xEls.pqGenBtn.disabled = true; xEls.pqEncBtn.disabled = true; xEls.pqDecBtn.disabled = true;
      }
      xEls.pqGenBtn.addEventListener("click", function () {
        showErr(xEls.pqErr, "");
        if (!pqAvailable()) return;
        try {
          var kp = libs().xwing.keygen();
          xEls.pqPub.value = b64encode(kp.publicKey);
          xEls.pqPriv.value = b64encode(kp.secretKey);
          if (xEls.pqLockNote) { xEls.pqLockNote.textContent = "This private key is not locked yet. Enter a key password above and press Protect private key with password to lock it before you copy or store it. Anything you copy stays in the clipboard until you copy something else."; xEls.pqLockNote.hidden = false; }
        } catch (e) {
          showErr(xEls.pqErr, "Key generation failed in this browser.");
        }
      });
      xEls.pqEncBtn.addEventListener("click", function () {
        showErr(xEls.pqErr, "");
        if (!pqAvailable()) return;
        var pub = b64decode(xEls.pqPub.value);
        var isXw = !!pub && pub.length === XWING_PK_LEN;
        if (!pub || (!isXw && pub.length !== 1184)) { showErr(xEls.pqErr, "The public key box does not hold a valid public key (base64: an X-Wing key of 1,216 bytes, or an older ML-KEM-768 key of 1,184 bytes) — generate a keypair or paste a complete key."); return; }
        if (!isXw) { showErr(xEls.pqErr, "That is an older ML-KEM-768 public key without the X25519 backup. Messages sealed to it earlier still open, but new messages are sealed only to X-Wing keys. Ask the recipient to generate a new X-Wing keypair and share its public key."); return; }
        if (xEls.pqText.value === "") { showErr(xEls.pqErr, "Type the message to seal first."); return; }
        var enc;
        try { enc = libs().xwing.encapsulate(pub); }
        catch (e) { showErr(xEls.pqErr, "Encapsulation failed — that public key is not usable."); return; }
        var kemHeader = new Uint8Array([FMT_MAGIC0, FMT_MAGIC1, FMT_V2, isXw ? TYPE_XWING : TYPE_KEM]);
        kemAesKey(enc.sharedSecret, isXw ? XWING_INFO : KEM_INFO).then(function (key) {
          return aesGcmEncrypt(key, TE.encode(xEls.pqText.value), concatBytes(kemHeader, enc.cipherText));
        }).then(function (r) {
          xEls.pqOut.value = b64encode(concatBytes(kemHeader, enc.cipherText, r.iv, r.ct));
        }).catch(function () {
          showErr(xEls.pqErr, "Sealing failed in this browser.");
        });
      });
      xEls.pqDecBtn.addEventListener("click", function () {
        showErr(xEls.pqErr, "");
        if (!pqAvailable()) return;
        var privRaw = b64decode(xEls.pqPriv.value);
        if (!privRaw || (privRaw.length !== 2400 && privRaw.length !== XWING_SK_LEN && !isV2(privRaw, TYPE_KEY))) { showErr(xEls.pqErr, PRIV_KEY_MSG); return; }
        var blob = b64decode(xEls.pqText.value);
        if (!blob || blob.length < PQ_KEM_CT_LEN + 12 + 16) { showErr(xEls.pqErr, "Paste a sealed blob (base64) into the Message box first — it looks too short or is not valid base64."); return; }
        getPrivateKey(privRaw).then(function (priv) {
          if (isV2(blob, TYPE_XWING) && blob.length >= 4 + XWING_CT_LEN + 12 + 16) {
            if (priv.length !== XWING_SK_LEN) throw new Error("wrong key kind");
            var xct = blob.subarray(4, 4 + XWING_CT_LEN), xss;
            try { xss = libs().xwing.decapsulate(xct, priv); } catch (e) { throw new Error("decap"); }
            return kemAesKey(xss, XWING_INFO).then(function (key) {
              return aesGcmDecrypt(key, blob.subarray(4 + XWING_CT_LEN, 4 + XWING_CT_LEN + 12), blob.subarray(4 + XWING_CT_LEN + 12), blob.subarray(0, 4 + XWING_CT_LEN));
            });
          }
          if (priv.length !== 2400) throw new Error("wrong key kind");
          var v2 = isV2(blob, TYPE_KEM) && blob.length >= 4 + PQ_KEM_CT_LEN + 12 + 16;
          var off = v2 ? 4 : 0;
          var kemCt = blob.subarray(off, off + PQ_KEM_CT_LEN);
          var shared;
          try { shared = window.MLKEM768.decapsulate(kemCt, priv); }
          catch (e) { throw new Error("decap"); }
          var iv = blob.subarray(off + PQ_KEM_CT_LEN, off + PQ_KEM_CT_LEN + 12), ct = blob.subarray(off + PQ_KEM_CT_LEN + 12);
          if (v2) return kemAesKey(shared, KEM_INFO).then(function (key) { return aesGcmDecrypt(key, iv, ct, blob.subarray(0, 4 + PQ_KEM_CT_LEN)); });
          /* legacy v1: the shared secret was used directly as the AES key */
          return importRawAesKey(shared).then(function (key) { return aesGcmDecrypt(key, iv, ct); });
        }).then(function (pt) {
          try { xEls.pqOut.value = utf8DecodeStrict(new Uint8Array(pt)); }
          catch (e) { showErr(xEls.pqErr, "Opened, but the contents are not readable text — this blob was not made by this tool."); }
        }).catch(function (e) {
          if (e && e.message === "nokey") return; /* message already shown */
          if (e && e.message === "wrong key kind") { showErr(xEls.pqErr, "That private key is the wrong kind for this blob — X-Wing blobs need an X-Wing private key (32 bytes), older blobs need an ML-KEM-768 private key (2,400 bytes)."); return; }
          showErr(xEls.pqErr, "Could not open this blob with that private key — the key does not match the public key the message was sealed to, or the blob is corrupted.");
        });
      });
      var PRIV_KEY_MSG = "The private key box does not hold a valid private key (base64: an X-Wing key of 32 bytes, an older ML-KEM-768 key of 2,400 bytes, or a password-protected key from this page) — paste the complete key that matches the public key.";
      /* Returns the raw private key (X-Wing 32 bytes or ML-KEM-768 2,400 bytes), unwrapping a password-protected key if needed. */
      function getPrivateKey(raw) {
        if (raw && (raw.length === 2400 || raw.length === XWING_SK_LEN)) return Promise.resolve(raw);
        if (raw && isV2(raw, TYPE_KEY)) {
          var kp = xEls.pqKeyPass ? xEls.pqKeyPass.value : "";
          if (!kp) { showErr(xEls.pqErr, "This private key is password-protected — enter its password in the key password box, then open again."); return Promise.reject(new Error("nokey")); }
          return openWithPassword(kp, raw, TYPE_KEY, false).then(function (k) {
            if (k.length !== 2400 && k.length !== XWING_SK_LEN) throw new Error("bad key");
            return k;
          }, function () {
            showErr(xEls.pqErr, "Could not unlock the private key — wrong key password, or the protected key is incomplete.");
            throw new Error("nokey");
          });
        }
        showErr(xEls.pqErr, PRIV_KEY_MSG);
        return Promise.reject(new Error("nokey"));
      }
      if (xEls.pqLockBtn) xEls.pqLockBtn.addEventListener("click", function () {
        showErr(xEls.pqErr, "");
        var raw = b64decode(xEls.pqPriv.value), kp = xEls.pqKeyPass.value;
        if (raw && isV2(raw, TYPE_KEY)) { showErr(xEls.pqErr, "This private key is already password-protected."); return; }
        if (!raw || (raw.length !== 2400 && raw.length !== XWING_SK_LEN)) { showErr(xEls.pqErr, "Generate a keypair or paste a raw private key (X-Wing 32 bytes, or ML-KEM-768 2,400 bytes) first."); return; }
        if (!kp) { showErr(xEls.pqErr, "Enter a key password first — you will need it to open messages with this key."); return; }
        var kgate = weakPasswordGate(xEls.pqLockBtn, kp, "Protect private key");
        if (kgate) { showErr(xEls.pqErr, kgate); return; }
        sealWithPassword(kp, raw, TYPE_KEY).then(function (blob) {
          xEls.pqPriv.value = b64encode(blob);
          showErr(xEls.pqErr, "");
          if (xEls.pqLockNote) { xEls.pqLockNote.textContent = "Private key is now password-protected. You can copy and store it; it opens only with the key password."; xEls.pqLockNote.hidden = false; }
        }).catch(function () { showErr(xEls.pqErr, "Could not protect the key in this browser."); });
      });
      function bindPassHint(input, hint) {
        if (!input || !hint) return;
        input.addEventListener("input", function () { var m = weakPasswordNote(input.value); hint.textContent = m; hint.hidden = !m; });
      }
      bindPassHint(xEls.aesPass, xEls.aesPassHint);
      bindPassHint(xEls.pqKeyPass, xEls.pqKeyPassHint);
      bindPassHint(xEls.stegPass, xEls.stegPassHint);
      xEls.pqCopyBtn.addEventListener("click", function () { copyText(xEls.pqOut.value, xEls.pqCopyBtn, "Copy output"); });
      xEls.pqPubCopy.addEventListener("click", function () { copyText(xEls.pqPub.value, xEls.pqPubCopy, "Copy public key"); });
      xEls.pqPrivCopy.addEventListener("click", function () { copyText(xEls.pqPriv.value, xEls.pqPrivCopy, "Copy private key"); });

      /* ---- 3) TC-9 toy cipher (experimental — see the warning in the panel) ---- */
      function toySeed(password, salt) {
        var s = 0x9e3779b9, i, r;
        var str = password + "|" + Array.prototype.join.call(salt, ",");
        for (r = 0; r < 3; r++) for (i = 0; i < str.length; i++) { s ^= str.charCodeAt(i) + ((s << 5) >>> 0); s = Math.imul(s, 0x85ebca6b) >>> 0; s ^= s >>> 13; }
        return s >>> 0;
      }
      function toyPRNG(seed) {
        var s = (seed >>> 0) || 0x12345678;
        return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s; };
      }
      function toyKeys(password, salt) {
        var seed = toySeed(password, salt);
        var rnd = toyPRNG(seed), sub = [], inv = [], ks = [], i, j, t;
        for (i = 0; i < 256; i++) sub.push(i);
        for (i = 255; i > 0; i--) { j = rnd() % (i + 1); t = sub[i]; sub[i] = sub[j]; sub[j] = t; }
        for (i = 0; i < 256; i++) inv[sub[i]] = i;
        for (i = 0; i < 256; i++) ks.push(rnd() & 255);
        return { seed: seed, sub: sub, inv: inv, ks: ks };
      }
      var TOY_ROUNDS = 4;
      function toyBlockPerm(K, r, blockIndex, blk) {
        var rnd = toyPRNG((K.seed ^ Math.imul(r + 1, 0x9e3779b9) ^ Math.imul(blockIndex + 1, 0x85ebca6b)) >>> 0);
        var perm = [], i, j, t;
        for (i = 0; i < blk; i++) perm.push(i);
        for (i = blk - 1; i > 0; i--) { j = rnd() % (i + 1); t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
        return perm;
      }
      function toyCrypt(bytes, K, decrypt) {
        var n = bytes.length, out = Array.prototype.slice.call(bytes), tmp = new Array(n), i, r, pos, blk, perm, invp;
        var order = [];
        for (r = 0; r < TOY_ROUNDS; r++) order.push(r);
        if (decrypt) order.reverse();
        for (var oi = 0; oi < order.length; oi++) {
          r = order[oi];
          if (!decrypt) {
            for (i = 0; i < n; i++) out[i] = K.sub[(out[i] ^ K.ks[(i + r * 37) & 255]) & 255];
            for (pos = 0; pos < n; pos += 64) {
              blk = Math.min(64, n - pos);
              if (blk > 1) {
                perm = toyBlockPerm(K, r, pos / 64, blk);
                for (i = 0; i < blk; i++) tmp[pos + perm[i]] = out[pos + i];
                for (i = 0; i < blk; i++) out[pos + i] = tmp[pos + i];
              }
            }
            for (i = 0; i < n; i++) out[i] = (out[i] + K.ks[(i * 3 + r * 91) & 255]) & 255;
          } else {
            for (i = 0; i < n; i++) out[i] = (out[i] - K.ks[(i * 3 + r * 91) & 255] + 256) & 255;
            for (pos = 0; pos < n; pos += 64) {
              blk = Math.min(64, n - pos);
              if (blk > 1) {
                perm = toyBlockPerm(K, r, pos / 64, blk);
                invp = [];
                for (i = 0; i < blk; i++) invp[perm[i]] = i;
                for (i = 0; i < blk; i++) tmp[pos + invp[i]] = out[pos + i];
                for (i = 0; i < blk; i++) out[pos + i] = tmp[pos + i];
              }
            }
            for (i = 0; i < n; i++) out[i] = K.inv[out[i]] ^ K.ks[(i + r * 37) & 255];
          }
        }
        return out;
      }
      xEls.toyEncBtn.addEventListener("click", function () {
        showErr(xEls.toyErr, "");
        var text = xEls.toyText.value, pw = xEls.toyPass.value;
        if (text === "") { showErr(xEls.toyErr, "Type the text to encrypt first."); return; }
        if (pw === "") { showErr(xEls.toyErr, "Enter a password."); return; }
        var salt = Array.from(crypto.getRandomValues(new Uint8Array(8)));
        var data = Array.from(TE.encode(text));
        var plain = [0x54, 0x43, 0x39, 0x01].concat(data); /* "TC9" + version */
        var ct = toyCrypt(plain, toyKeys(pw, salt), false);
        xEls.toyOut.value = b64encode(new Uint8Array(salt.concat(ct)));
      });
      xEls.toyDecBtn.addEventListener("click", function () {
        showErr(xEls.toyErr, "");
        var blob = b64decode(xEls.toyText.value), pw = xEls.toyPass.value;
        if (!blob || blob.length < 13) { showErr(xEls.toyErr, "Paste a TC-9 blob (base64) into the Text box first."); return; }
        if (pw === "") { showErr(xEls.toyErr, "Enter the password the blob was encrypted with."); return; }
        var salt = Array.prototype.slice.call(blob.subarray(0, 8));
        var ct = Array.prototype.slice.call(blob.subarray(8));
        var pt = toyCrypt(ct, toyKeys(pw, salt), true);
        if (!(pt[0] === 0x54 && pt[1] === 0x43 && pt[2] === 0x39 && pt[3] === 0x01)) {
          showErr(xEls.toyErr, "Could not decrypt — wrong password, or this is not a TC-9 blob.");
          return;
        }
        try { xEls.toyOut.value = utf8DecodeStrict(new Uint8Array(pt.slice(4))); }
        catch (e) { showErr(xEls.toyErr, "Could not decrypt — wrong password, or this is not a TC-9 blob."); }
      });
      xEls.toyCopyBtn.addEventListener("click", function () { copyText(xEls.toyOut.value, xEls.toyCopyBtn, "Copy output"); });

      /* ---- 4) Steganography (LSB, length-prefixed) ---- */
      var stegImg = null; /* { data: ImageData, canvas: HTMLCanvasElement } */
      function stegCapacityBytes(img) { return Math.floor(img.data.width * img.data.height * 3 / 8); }
      function stegPayloadBytes() {
        var msg = TE.encode(xEls.stegMsg.value).length;
        return xEls.stegPass.value ? (1 + PW_HEADER_LEN + msg + 16) : (1 + msg);
      }
      function plural(n, one, many) { return n.toLocaleString("en-US") + " " + (n === 1 ? one : many); }
      function updateStegCap() {
        if (!stegImg) { xEls.stegCap.textContent = "Choose an image to see how much text it can hold."; xEls.stegCap.classList.remove("over"); return; }
        var total = stegCapacityBytes(stegImg);
        var usable = Math.max(0, total - 4);
        var need = stegPayloadBytes();
        var msgLen = xEls.stegMsg.value.length;
        xEls.stegCap.innerHTML = "";
        xEls.stegCap.appendChild(document.createTextNode("This image (" + stegImg.data.width + "×" + stegImg.data.height + ") can hold "));
        var a = document.createElement("span"); a.className = "mono"; a.textContent = plural(usable, "byte", "bytes"); xEls.stegCap.appendChild(a);
        xEls.stegCap.appendChild(document.createTextNode(" of payload. Your message is "));
        var b = document.createElement("span"); b.className = "mono"; b.textContent = plural(msgLen, "character", "characters"); xEls.stegCap.appendChild(b);
        xEls.stegCap.appendChild(document.createTextNode(" and needs "));
        var c = document.createElement("span"); c.className = "mono"; c.textContent = plural(need, "byte", "bytes"); xEls.stegCap.appendChild(c);
        xEls.stegCap.appendChild(document.createTextNode(need > usable ? " — too long for this image." : " — fits."));
        xEls.stegCap.classList.toggle("over", need > usable);
      }
      function loadImageFile(file, cb) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          var canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
          var ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          cb({ data: ctx.getImageData(0, 0, canvas.width, canvas.height), canvas: canvas });
        };
        img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
        img.src = url;
      }
      xEls.stegFile.addEventListener("change", function () {
        showErr(xEls.stegErr, "");
        xEls.stegOk.hidden = true;
        xEls.stegResult.innerHTML = "";
        var f = xEls.stegFile.files && xEls.stegFile.files[0];
        if (!f) { stegImg = null; updateStegCap(); return; }
        loadImageFile(f, function (loaded) {
          if (!loaded) { stegImg = null; showErr(xEls.stegErr, "That file could not be read as an image."); updateStegCap(); return; }
          stegImg = loaded;
          updateStegCap();
        });
      });
      xEls.stegMsg.addEventListener("input", updateStegCap);
      xEls.stegPass.addEventListener("input", updateStegCap);

      function embedPayload(img, payload) {
        var d = img.data.data;
        var totalBits = (4 + payload.length) * 8;
        var stream = new Uint8Array(4 + payload.length);
        stream[0] = (payload.length >>> 24) & 255;
        stream[1] = (payload.length >>> 16) & 255;
        stream[2] = (payload.length >>> 8) & 255;
        stream[3] = payload.length & 255;
        stream.set(payload, 4);
        var bitIdx = 0, px = 0;
        while (bitIdx < totalBits) {
          var byte = stream[bitIdx >> 3];
          var bit = (byte >> (7 - (bitIdx & 7))) & 1;
          d[px] = (d[px] & 0xFE) | bit;
          bitIdx++; px++;
          if (px % 4 === 3) px++; /* skip alpha */
        }
        var ctx = img.canvas.getContext("2d", { willReadFrequently: true });
        ctx.putImageData(img.data, 0, 0);
        return img.canvas;
      }
      function extractPayload(img) {
        var d = img.data.data;
        var totalBytes = stegCapacityBytes(img);
        function readBytes(startByte, count) {
          var out = new Uint8Array(count);
          for (var b = 0; b < count; b++) {
            var v = 0;
            for (var k = 0; k < 8; k++) {
              var bitPos = (startByte + b) * 8 + k;
              var px = bitPos + Math.floor(bitPos / 3);
              v = (v << 1) | (d[px] & 1);
            }
            out[b] = v;
          }
          return out;
        }
        var lenBytes = readBytes(0, 4);
        var len = ((lenBytes[0] << 24) | (lenBytes[1] << 16) | (lenBytes[2] << 8) | lenBytes[3]) >>> 0;
        if (len === 0 || len > totalBytes - 4) return null;
        return readBytes(4, len);
      }

      xEls.stegHideBtn.addEventListener("click", function () {
        showErr(xEls.stegErr, "");
        xEls.stegOk.hidden = true;
        xEls.stegResult.innerHTML = "";
        if (!stegImg) { showErr(xEls.stegErr, "Choose a cover image first."); return; }
        if (xEls.stegMsg.value === "") { showErr(xEls.stegErr, "Type the message to hide first."); return; }
        var msgBytes = TE.encode(xEls.stegMsg.value);
        var pw = xEls.stegPass.value;
        if (pw && xEls.stegPassConfirm && xEls.stegPassConfirm.value !== pw) { showErr(xEls.stegErr, "The two passwords do not match. Type the same password in both boxes, because a typo would make the message impossible to read back."); return; }
        if (pw) { var sgate = weakPasswordGate(xEls.stegHideBtn, pw, "Hide message"); if (sgate) { showErr(xEls.stegErr, sgate); return; } }
        var usable = stegCapacityBytes(stegImg) - 4;
        function finish(payload) {
          if (payload.length > usable) {
            showErr(xEls.stegErr, "That message needs " + payload.length.toLocaleString("en-US") + " bytes but this image can only hold " + Math.max(0, usable).toLocaleString("en-US") + " — shorten the message or pick a larger image.");
            return;
          }
          /* Browsers store canvas pixels with premultiplied alpha, so the low bits of
             transparent or see-through pixels do not survive. Refuse such covers
             instead of reporting success for a message that cannot be read back. */
          var pxNeeded = Math.ceil((4 + payload.length) * 8 / 3), ad = stegImg.data.data;
          for (var ai = 0; ai < pxNeeded; ai++) {
            if (ad[ai * 4 + 3] !== 255) {
              showErr(xEls.stegErr, "This image has transparent or see-through pixels where the message would go, and browsers cannot hide data in those reliably. Use an image without transparency, such as a JPG or a flattened PNG.");
              return;
            }
          }
          var canvas = embedPayload(stegImg, payload);
          canvas.toBlob(function (blob) {
            if (!blob) { showErr(xEls.stegErr, "The browser could not build the PNG."); return; }
            var url = URL.createObjectURL(blob);
            var imgEl = document.createElement("img");
            imgEl.className = "steg-img";
            imgEl.alt = "Image with the hidden message embedded";
            imgEl.src = url;
            var link = document.createElement("a");
            link.className = "dl-link";
            link.href = url;
            link.download = "stego-image.png";
            link.textContent = "Download PNG with hidden message";
            xEls.stegResult.appendChild(imgEl);
            xEls.stegResult.appendChild(link);
            xEls.stegOk.textContent = "Done — " + payload.length.toLocaleString("en-US") + " payload bytes hidden in the PNG. Keep it as PNG: converting to JPG would destroy the message.";
            xEls.stegOk.hidden = false;
          }, "image/png");
        }
        if (pw) {
          sealWithPassword(pw, msgBytes, TYPE_STEG).then(function (sealed) {
            finish(concatBytes(new Uint8Array([1]), sealed));
          }).catch(function () { showErr(xEls.stegErr, "Password encryption failed in this browser."); });
        } else {
          finish(concatBytes(new Uint8Array([0]), msgBytes));
        }
      });

      xEls.stegReadBtn.addEventListener("click", function () {
        showErr(xEls.stegReadErr, "");
        xEls.stegOut.value = "";
        var f = xEls.stegFile2.files && xEls.stegFile2.files[0];
        if (!f) { showErr(xEls.stegReadErr, "Choose a PNG made by this tool first."); return; }
        loadImageFile(f, function (loaded) {
          if (!loaded) { showErr(xEls.stegReadErr, "That file could not be read as an image."); return; }
          var payload = extractPayload(loaded);
          if (!payload || payload.length < 1) { showErr(xEls.stegReadErr, "No hidden message found — this image does not carry a payload in this tool's format (or it was re-saved as JPG, which destroys the data)."); return; }
          var flags = payload[0], body = payload.subarray(1);
          if (flags & 1) {
            var pw = xEls.stegPass2.value;
            if (!pw) { showErr(xEls.stegReadErr, "This message is password-protected — enter the password used when hiding it, then extract again."); return; }
            openWithPassword(pw, body, TYPE_STEG).then(function (pt) {
              try { xEls.stegOut.value = utf8DecodeStrict(pt); }
              catch (e) { showErr(xEls.stegReadErr, "Decrypted, but the contents are not readable text."); }
            }).catch(function () {
              showErr(xEls.stegReadErr, "Could not decrypt the hidden message — wrong password.");
            });
          } else {
            try { xEls.stegOut.value = utf8DecodeStrict(body); }
            catch (e) { showErr(xEls.stegReadErr, "A payload was found but it is not readable text — this image was probably not made by this tool."); }
          }
        });
      });
      xEls.stegCopyBtn.addEventListener("click", function () { copyText(xEls.stegOut.value, xEls.stegCopyBtn, "Copy message"); });

      /* Shared with the file encryption panel (cryptoToolsUI.js), which uses the same password blob format, type 0x04. */
      globalThis.HEXANVIL_PW = { seal: sealWithPassword, open: openWithPassword, isV2: isV2, weakNote: weakPasswordNote, weakGate: weakPasswordGate, TYPE_FILE: 0x04 };

      render4("init");
      render6();
}
