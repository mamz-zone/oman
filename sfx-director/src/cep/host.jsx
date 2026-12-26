/*
 * The part of SFX Director that runs inside After Effects 22 to 27, in its
 * scripting language of 1999: no JSON, no array helpers, and nested "a ? b : c"
 * is read wrongly there, so none is used. Every call is one undo step at most
 * and answers with text.
 */
var SFX_DIRECTOR = (function () {
  var known = {};

  /* ---------- answers as JSON ---------- */
  function quote(s) {
    var out = '"', i, c, n;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      n = s.charCodeAt(i);
      if (c === '"' || c === "\\") out += "\\" + c;
      else if (n < 32 || n > 126) out += "\\u" + ("000" + n.toString(16)).slice(-4);
      else out += c;
    }
    return out + '"';
  }
  function text(v) {
    var parts = [], i, k;
    if (v === null || v === undefined) return "null";
    if (typeof v === "number") return isFinite(v) ? String(v) : "null";
    if (typeof v === "boolean") return v ? "true" : "false";
    if (typeof v === "string") return quote(v);
    if (typeof v.length === "number") {
      for (i = 0; i < v.length; i++) parts.push(text(v[i]));
      return "[" + parts.join(",") + "]";
    }
    for (k in v) if (v.hasOwnProperty(k)) parts.push(quote(k) + ":" + text(v[k]));
    return "{" + parts.join(",") + "}";
  }

  /* ---------- finding things ---------- */
  function failure(code, message) {
    var e = new Error(message || code);
    e.sfx = code;
    return e;
  }
  function toFile(path) {
    // A percent sign would be read as the start of an encoded letter.
    return new File(path.replace(/%/g, "%25"));
  }
  function pathOf(file) {
    return file ? file.fsName : "";
  }
  function isComp(item) {
    return !!item && item.numLayers !== undefined && item.layers !== undefined;
  }
  function isFolder(item) {
    return !!item && item.numItems !== undefined;
  }
  function compOf(id) {
    var i, item;
    try {
      if (known[id] && known[id].id === id) return known[id];
    } catch (gone) {
      known[id] = null;
    }
    for (i = 1; i <= app.project.numItems; i++) {
      item = app.project.item(i);
      if (item.id === id) {
        known[id] = item;
        return item;
      }
    }
    throw failure("NO_SEQUENCE", "The composition is gone");
  }
  function folderOf(name) {
    var i, item;
    for (i = 1; i <= app.project.numItems; i++) {
      item = app.project.item(i);
      if (item.name === name && isFolder(item)) return item;
    }
    return app.project.items.addFolder(name);
  }
  /** Import one file into the plugin's folder. */
  function bring(path, folder) {
    var file = toFile(path), item;
    if (!file.exists) throw failure("IMPORT_FAILED", "Not found: " + path);
    try {
      item = app.project.importFile(new ImportOptions(file));
    } catch (e) {
      throw failure("IMPORT_FAILED", e.message);
    }
    if (!item) throw failure("IMPORT_FAILED", path);
    item.parentFolder = folder;
    return item;
  }
  /** Take a layer away, and its file from the project too when the plugin brought it and nothing else uses it. */
  function drop(layer, folder) {
    var source = layer.source, inside, uses;
    layer.locked = false;
    layer.remove();
    try {
      inside = source.parentFolder && source.parentFolder.name === folder;
      uses = source.usedIn;
      if (inside && uses && uses.length === 0) source.remove();
    } catch (e) {
      // A file left in the project does no harm.
      inside = false;
    }
  }
  /** Draw a volume line on a layer. True when it has every point. */
  function draw(layer, points) {
    var levels = levelsOf(layer), base = levels.value, k;
    for (k = 0; k < points.length; k++) levels.setValueAtTime(layer.startTime + points[k][0], [base[0] + points[k][1], base[1] + points[k][1]]);
    return levels.numKeys >= points.length;
  }
  function step(label, work) {
    app.beginUndoGroup("SFX Director: " + label);
    try {
      return work();
    } finally {
      app.endUndoGroup();
    }
  }
  function stretchOf(layer) {
    return (Number(layer.stretch) || 100) / 100;
  }
  /** A layer by its place, as long as it is still the one that was read. */
  function layerAt(comp, at, name) {
    var layer = at <= comp.numLayers ? comp.layer(at) : null;
    if (!layer || (name && nameOf(layer) !== name)) throw failure("PREMIERE_REJECTED", "The layers have changed. Try again");
    return layer;
  }
  function fileOf(layer) {
    var source = layer.source;
    return source ? pathOf(source.file) : "";
  }
  function nameOf(layer) {
    var path = fileOf(layer);
    return path ? path.replace(/^.*[\\\/]/, "") : layer.name || "";
  }

  /* ---------- reading ---------- */
  function describe(comp) {
    return {
      id: comp.id, name: comp.name, width: comp.width, height: comp.height, frameRate: comp.frameRate, duration: comp.duration, pixelAspect: comp.pixelAspect,
      numLayers: comp.numLayers, workAreaStart: comp.workAreaStart, workAreaDuration: comp.workAreaDuration, time: comp.time
    };
  }
  function levelsOf(layer) {
    return layer.property("ADBE Audio Group").property("ADBE Audio Levels");
  }
  /** Nothing drawn on its volume and no effects. */
  function isPlain(layer) {
    try {
      return !levelsOf(layer).numKeys && !layer.property("ADBE Effect Parade").numProperties;
    } catch (e) {
      return false;
    }
  }
  function audioOf(comp) {
    var out = [], i, layer;
    for (i = 1; i <= comp.numLayers; i++) {
      layer = comp.layer(i);
      if (!layer.hasAudio || layer.audioEnabled === false) continue;
      out.push({
        index: i, name: layer.name || "", file: fileOf(layer), clip: nameOf(layer), selected: !!layer.selected, plain: isPlain(layer),
        start: Math.min(layer.inPoint, layer.outPoint), end: Math.max(layer.inPoint, layer.outPoint),
        offset: (layer.inPoint - layer.startTime) / stretchOf(layer), speed: layer.timeRemapEnabled ? 0 : 1 / stretchOf(layer)
      });
    }
    return out;
  }
  var MOVES = ["ADBE Opacity", "ADBE Position", "ADBE Scale", "ADBE Rotate Z"];
  /** Fades drawn with opacity, and a fingerprint of what moves, so a changed edit is scanned again. */
  function look(layer, toMain, start, end, out, place) {
    var print = [], transform, effects, i, k, p, n, keys, a, b;
    try {
      transform = layer.property("ADBE Transform Group");
      for (i = 0; i < MOVES.length; i++) {
        p = transform.property(MOVES[i]);
        n = p ? p.numKeys || 0 : 0;
        keys = [];
        for (k = 1; k <= Math.min(n, 60); k++) keys.push([toMain(p.keyTime(k)), p.keyValue(k)]);
        if (n) print.push(keys);
        else print.push(p ? p.value : null);
        if (i > 0) continue;
        for (k = 1; k < keys.length; k++) {
          a = keys[k - 1];
          b = keys[k];
          if (Math.abs(Number(b[1]) - Number(a[1])) >= 50 && b[0] - a[0] >= 0.12 && a[0] < end && b[0] > start) out.fades.push({ name: "Opacity", start: Math.max(start, a[0]), end: Math.min(end, b[0]), track: place });
        }
      }
      effects = layer.property("ADBE Effect Parade");
      n = effects ? effects.numProperties : 0;
      for (i = 1; i <= Math.min(20, n); i++) print.push(effects.property(i).matchName);
    } catch (e) {
      // The picture scan does not depend on this.
      print.push(String(e.message));
    }
    out.look.push(print);
  }
  /** Visible layers with their edges in the time of the main composition, also those inside precompositions. */
  function pictures(comp, toMain, from, to, depth, out) {
    // Counted among the pictures only: a sound layer above them is no change of the edit.
    var place = depth * 1000, i, layer, a, b, start, end;
    function inside(inner) {
      return function (t) {
        return toMain(inner.startTime + t * stretchOf(inner));
      };
    }
    for (i = 1; i <= comp.numLayers; i++) {
      layer = comp.layer(i);
      if (!layer.hasVideo || !layer.enabled || layer.adjustmentLayer || layer.nullLayer || layer.guideLayer) continue;
      a = toMain(layer.inPoint);
      b = toMain(layer.outPoint);
      start = Math.max(from, Math.min(a, b));
      end = Math.min(to, Math.max(a, b));
      if (!(end > start + 0.0001)) continue;
      place++;
      out.clips.push({ name: layer.name || "", start: start, end: end, track: place });
      look(layer, toMain, start, end, out, place);
      if (depth < 3 && isComp(layer.source) && !layer.timeRemapEnabled) pictures(layer.source, inside(layer), start, end, depth + 1, out);
    }
  }

  /* ---------- what the panel may ask for ---------- */
  var actions = {
    context: function () {
      var comp = app.project ? app.project.activeItem : null;
      return { version: app.version, path: app.project ? pathOf(app.project.file) : "", comp: isComp(comp) ? describe(comp) : null };
    },
    /** After Effects has a switch that keeps scripts from writing files. */
    mayWrite: function () {
      var value = null;
      try {
        value = app.preferences.getPrefAsLong("Main Pref Section", "Pref_SCRIPTING_FILE_NETWORK_SECURITY");
      } catch (e) {
        value = null;
      }
      return value === 0 ? false : true;
    },
    missing: function () {
      var out = [], comp = app.project ? app.project.activeItem : null;
      function want(object, name, label) {
        if (!object || object[name] === undefined) out.push(label + "." + name);
      }
      want(app, "beginUndoGroup", "app");
      want(app.project, "importFile", "project");
      want(app.project, "item", "project");
      want(app.project.items, "addComp", "items");
      want(app.project.items, "addFolder", "items");
      if (isComp(comp)) {
        want(comp, "saveFrameToPng", "comp");
        want(comp, "markerProperty", "comp");
      }
      return out;
    },
    read: function (o) {
      var comp = compOf(o.comp), out = { clips: [], fades: [], look: [] };
      pictures(comp, function (t) { return t; }, 0, comp.duration, 0, out);
      out.audio = audioOf(comp);
      return out;
    },
    audio: function (o) {
      return audioOf(compOf(o.comp));
    },
    seek: function (o) {
      compOf(o.comp).time = o.time;
      return true;
    },

    importFiles: function (o) {
      var n;
      for (n = 0; n < o.paths.length; n++) if (!toFile(o.paths[n]).exists) throw failure("IMPORT_FAILED", "Not found: " + o.paths[n]);
      return step("import", function () {
        var folder = folderOf(o.folder), out = [], i;
        for (i = 0; i < o.paths.length; i++) out.push(bring(o.paths[i], folder).id);
        return out;
      });
    },
    place: function (o) {
      return step("place sounds", function () {
        var comp = compOf(o.comp), folder = folderOf(o.folder), items = [], before = [], gone = [], done = 0, problems = [], i, k, layer, stays;
        // Everything new is in the project first; only then do earlier sounds make room.
        for (i = 0; i < o.clips.length; i++) items.push(bring(o.clips[i].path, folder));
        for (i = 0; i < o.gone.length; i++) gone.push(layerAt(comp, o.gone[i].at, o.gone[i].name));
        for (i = 1; i <= comp.numLayers; i++) {
          stays = comp.layer(i).selected;
          for (k = 0; k < o.gone.length; k++) if (o.gone[k].at === i) stays = false;
          if (stays) before.push(comp.layer(i));
        }
        for (i = 0; i < gone.length; i++) drop(gone[i], o.folder);
        for (i = 0; i < o.clips.length; i++) {
          layer = comp.layers.add(items[i]);
          // Set outright: a preference may put new layers elsewhere.
          layer.startTime = o.clips[i].time;
          layer.comment = o.clips[i].lane;
          layer.moveToEnd();
          layer.selected = false;
          if (!o.clips[i].points) continue;
          try {
            if (draw(layer, o.clips[i].points)) done++;
          } catch (e) {
            problems.push(layer.name + ": " + e.message);
          }
        }
        for (i = 0; i < before.length; i++) before[i].selected = true;
        return { done: done, problems: problems };
      });
    },
    replace: function (o) {
      return step("update sound", function () {
        var comp = compOf(o.comp), folder = folderOf(o.folder), old = layerAt(comp, o.at, o.name), layer = comp.layers.add(bring(o.path, folder)), drawn = false, value;
        layer.startTime = o.time;
        layer.comment = old.comment || "";
        layer.moveBefore(old);
        try {
          value = levelsOf(old).value;
          if (!levelsOf(old).numKeys && (value[0] || value[1])) levelsOf(layer).setValue([value[0], value[1]]);
        } catch (e) {
          // Without a volume there is nothing to hand on.
          value = null;
        }
        try {
          if (o.points) drawn = draw(layer, o.points);
        } catch (e) {
          drawn = false;
        }
        drop(old, o.folder);
        layer.selected = true;
        return drawn;
      });
    },
    remove: function (o) {
      return step("remove sounds", function () {
        var comp = compOf(o.comp), gone = [], i;
        for (i = 0; i < o.layers.length; i++) gone.push(layerAt(comp, o.layers[i].at, o.layers[i].name));
        for (i = 0; i < gone.length; i++) drop(gone[i], o.folder);
        return gone.length;
      });
    },
    markers: function (o) {
      return step("markers", function () {
        var comp = compOf(o.comp), markers = comp.markerProperty, near = 0.5 / comp.frameRate, i, k, taken;
        for (i = 0; i < o.sounds.length; i++) {
          // A marker of the user's own at this moment is never replaced.
          taken = false;
          for (k = 1; k <= markers.numKeys; k++) if (Math.abs(markers.keyTime(k) - o.sounds[i].time) < near) taken = true;
          if (!taken) markers.setValueAtTime(o.sounds[i].time, new MarkerValue(o.sounds[i].text));
        }
        return true;
      });
    },
    removeMarkers: function (o) {
      var markers = compOf(o.comp).markerProperty, near = 0.5 / compOf(o.comp).frameRate, ours = [], i, k;
      // From the last to the first, so the numbers stay right.
      for (k = markers.numKeys; k > 0; k--) {
        for (i = 0; i < o.sounds.length; i++) {
          if (Math.abs(markers.keyTime(k) - o.sounds[i].time) < near && markers.keyValue(k).comment === o.sounds[i].text) {
            ours.push(k);
            break;
          }
        }
      }
      if (!ours.length) return 0;
      return step("remove markers", function () {
        for (i = 0; i < ours.length; i++) markers.removeKey(ours[i]);
        return ours.length;
      });
    },
    fades: function (o) {
      return step("fades", function () {
        var comp = compOf(o.comp), done = 0, problems = [], i;
        for (i = 0; i < o.layers.length; i++) {
          try {
            if (draw(layerAt(comp, o.layers[i].at, o.layers[i].name), o.layers[i].points)) done++;
          } catch (e) {
            problems.push(o.layers[i].name + ": " + e.message);
          }
        }
        return { done: done, problems: problems };
      });
    },

    /** End the music and put an ending right behind it, at the volume the music had there. */
    joinEnding: function (o) {
      return step("music ending", function () {
        var comp = compOf(o.comp), music = layerAt(comp, o.music.at, o.music.name), old = o.old ? layerAt(comp, o.old.at, o.old.name) : null, kept = true, value = null, extras = 0, folder = folderOf(o.folder), item = bring(o.path, folder), ending;
        try {
          value = music.property("ADBE Audio Group").property("ADBE Audio Levels").valueAtTime(o.time, false);
          extras = music.property("ADBE Effect Parade").numProperties;
        } catch (e) {
          kept = false;
        }
        if (old) drop(old, o.folder);
        music.outPoint = o.time;
        ending = comp.layers.add(item);
        ending.startTime = o.time;
        ending.comment = "SFX Director";
        ending.moveBefore(music);
        if (value && (value[0] || value[1])) ending.property("ADBE Audio Group").property("ADBE Audio Levels").setValue([value[0], value[1]]);
        music.selected = false;
        ending.selected = true;
        return { kept: kept, extras: extras };
      });
    },
    bringBack: function (o) {
      return step("whole music", function () {
        var comp = compOf(o.comp), music = layerAt(comp, o.music.at, o.music.name), old = layerAt(comp, o.old.at, o.old.name);
        drop(old, o.folder);
        music.outPoint = o.end;
        music.selected = true;
        return Math.abs(music.outPoint - o.end) < 0.01;
      });
    },

    /* a small temporary composition that shows the user's one, for reading frames */
    stage: function (o) {
      return step("read frames", function () {
        var main = compOf(o.comp), comp = app.project.items.addComp(o.name, o.width, o.height, main.pixelAspect || 1, main.duration, main.frameRate), layer = comp.layers.add(main);
        comp.parentFolder = folderOf(o.folder);
        layer.startTime = 0;
        if (o.width !== main.width) layer.property("ADBE Transform Group").property("ADBE Scale").setValue([(o.width / main.width) * 100, (o.height / main.height) * 100]);
        comp.resolutionFactor = [o.factor, o.factor];
        known[comp.id] = comp;
        return comp.id;
      });
    },
    saveFrame: function (o) {
      compOf(o.comp).saveFrameToPng(o.time, toFile(o.path));
      return true;
    },
    dropStage: function (o) {
      return step("read frames", function () {
        compOf(o.comp).remove();
        known[o.comp] = null;
        return true;
      });
    },
    closeStages: function (o) {
      var old = [], i, item, folder;
      for (i = 1; i <= app.project.numItems; i++) {
        item = app.project.item(i);
        if (item.name === o.name && isComp(item)) old.push(item);
      }
      if (!old.length) return 0;
      return step("read frames", function () {
        folder = old[0].parentFolder;
        for (i = 0; i < old.length; i++) old[i].remove();
        known = {};
        // The folder was made for this composition when nothing else is in it.
        if (folder && folder.name === o.folder && folder.numItems === 0) folder.remove();
        return old.length;
      });
    },

    /* for the check tab */
    testComp: function (o) {
      return step("test", function () {
        var comp = app.project.items.addComp(o.name, 320, 180, 1, 12, o.fps);
        known[comp.id] = comp;
        return describe(comp);
      });
    },
    discard: function (o) {
      var ours = [], i, item, folder = null;
      for (i = 1; i <= app.project.numItems; i++) {
        item = app.project.item(i);
        if (item.name.indexOf(o.prefix) === 0) ours.push(item);
        if (item.name === o.folder && isFolder(item)) folder = item;
      }
      if (!ours.length) return 0;
      return step("clean up", function () {
        for (i = 0; i < ours.length; i++) ours[i].remove();
        if (folder && folder.numItems === 0) folder.remove();
        return ours.length;
      });
    }
  };

  return {
    run: function (name, args) {
      try {
        return text({ ok: actions[name](args) });
      } catch (e) {
        return text({ code: e.sfx || "", error: String(e.message || e), line: e.sfx ? null : e.line });
      }
    }
  };
})();
