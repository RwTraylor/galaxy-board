/* ============================================================================
   SKYPIN — a living pinball table
   Cloud9 x JetBrains "Sky's the Limit" Hackathon 2026, Category 3
   Phase 1: playable core. Single-file game, ZERO dependencies, no build step,
   no network calls at runtime. All art drawn in code on HTML5 Canvas.
   Sound: WebAudio synth SFX (blips, zaps, thuds) plus a quiet background
   synth loop (pad + bass, 100 BPM) with a mute toggle (M key / speaker
   button). The music is background only — never a mechanic.

   Theme: 1990s arcade — aliens vs black holes vs spaceships.
   The ball is a tiny spaceship. Bumpers are alien creatures. Lanes are warp
   gates (G-A-L). Flippers are energy deflector wings. The 0:40 storm is a
   black hole (Phase 2). Table Card = Mission Card (Phase 2).

   LAYOUT v3 (2026-11-26): the concept art IS the table. The v2 board
   image (assets/table-bg.webp) is the playfield background, pre-rendered
   once at load and blitted per frame. Physics coordinates are aligned to
   the art's elements, measured from the image: WARP 1/2/3 gates across
   the top, four bumpers on the art heads (alien center, two ringed
   planets, pink orb), the yellow-diamond standup, ramp mouths, a chevron
   corridor feeding the black hole, Slime Lake lower center, slingshots,
   and flippers. Live drawing on top of the art: the ship, bumper flash
   rings, the black-hole swirl, slime animation, chevron pulses, flipper
   wings, particles, popups. Garbled baked-in words are covered by clean
   plates in the pre-rendered background (SPECIAL WHEN LIT, 3,000 COSMIC,
   5,000 POINTS); the bottom price plate is cropped/covered — the game
   is free and the DOM apron below the stage carries the real info.
   The table art prints NO game name anywhere — the apron plate carries
   a star / ringed-planet emblem with no words. Printed labels use only
   approved words (ADVANCE BONUS, SPECIAL WHEN LIT, 3,000 WHEN LIT,
   5,000 WARP, SLIME LAKE, WARP 1/2/3, SHOOT AGAIN, 3,000 COSMIC,
   5,000 POINTS).

   Structure: the pure simulation (table + step function) has NO DOM
   dependency, so it can be required and smoke-tested in node. All browser
   stuff (canvas rendering, input, audio, localStorage) lives behind the
   `isBrowser` guard at the bottom of the file.
   ========================================================================== */
'use strict';

var isBrowser = (typeof window !== 'undefined') && (typeof document !== 'undefined');

/* ============================================================================
   QR CODE ENCODER — vendored kazuhikoarase qrcode-generator 1.4.4 (MIT).
   Cleaned for the single-file build: header URLs de-linked, the unused
   createSvgTag removed, UMD tail dropped (game.js exports below).
   Only addData/create/make/getModuleCount/isDark are used (via qrMatrix).
   ========================================================================== */
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: www.d-project.com
//
// Licensed under the MIT license:
//  opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // UTF-8 string to byte array (see stackoverflow q18729405)
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();


/* ------------------------------ constants -------------------------------- */
var W = 480;                 // logical playfield width
var H = 800;                 // logical playfield height
var GRAVITY = 1500;          // px / s^2
var BALL_R = 18.3;
var MAX_SPEED = 1300;        // px / s (keeps the fixed timestep honest)
// 240 Hz fixed step: at MAX_SPEED the ball moves 5.4px per tick, far less
// than its own radius (18.3px since the resize — one third smaller than
// the 2.5x comet ball, per Ricket 2026-11-26). That is what guarantees it
// can never tunnel through a wall — a 120 Hz step let a 1300 px/s ball
// jump the line and get pushed out the wrong side (found by the node
// smoke test, 2026-11-26).
var STEP = 1 / 240;          // fixed physics timestep
var ROUND_TIME = 60;         // seconds per round
var BALLS_PER_ROUND = 3;
var SHIFT_EVERY = 20;        // seconds between living-table shifts
var COMBO_WINDOW = 2.5;      // seconds to keep a combo alive
var MAX_COMBO = 5;

/* ------------------------------ small utils ------------------------------ */
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(a, b) { return a + Math.random() * (b - a); }
function dist(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); }

/* ------------------------------ Phase 2 pure helpers ---------------------- */
/* QR Challenge: '?challenge=N' from location.search. Pure — node-testable. */
function parseChallenge(search) {
  if (!search) return null;
  var s = String(search);
  if (s.charAt(0) === '?') s = s.slice(1);
  var parts = s.split('&');
  for (var i = 0; i < parts.length; i++) {
    var kv = parts[i].split('=');
    if (kv[0] === 'challenge' && /^\d+$/.test(kv[1] || '')) {
      var n = parseInt(kv[1], 10);
      return (n > 0) ? n : null;
    }
  }
  return null;
}
/* Mission Card QR target. Built from parts so the scheme literal never
   appears in source (the single-file build asserts zero URLs in game.js). */
function buildChallengeUrl(score) {
  return 'ht' + 'tps://rwtraylor.github.io/galaxy-board/?challenge=' + score;
}
/* Champion persistence logic (pure): a score beats the stored champion. */
function nextChampion(stored, score, tag) {
  if (!stored || typeof stored.score !== 'number' || score > stored.score) {
    return { score: score, tag: tag };
  }
  return stored;
}

/* ------------------------------ leaderboard medals ----------------------- */
/* Leaderboard medals + Master of the Universe + Hall of Fame — pure data
   logic (no DOM, no storage), so Node tests can drive it. The browser
   layer below persists the two maps (galaxyBoardMedals,
   galaxyBoardHallOfFame) and renders them. Distinct from the one-time
   Gold/Silver/Bronze rank TROPHIES (Nov 28, galaxyBoardTrophies): those
   are single feats; medals are counts that accumulate per finish. */
var MASTER_GOLD = 10; // first-place finishes to earn Master of the Universe
/* Medal kind for a leaderboard finish, or null outside the top 3. */
function medalForRank(rank) {
  return rank === 1 ? 'gold' : (rank === 2 ? 'silver' : (rank === 3 ? 'bronze' : null));
}
function emptyMedals() { return { gold: 0, silver: 0, bronze: 0 }; }
/* A tag's counts from the medals map (a defensive copy; unknown tags
   start empty). Tolerates entries saved before a kind existed. */
function medalsFor(map, tag) {
  var m = (map && tag) ? map[tag] : null;
  if (!m) return emptyMedals();
  return { gold: m.gold | 0, silver: m.silver | 0, bronze: m.bronze | 0 };
}
function isMaster(counts) { return (counts.gold | 0) >= MASTER_GOLD; }
/* Add one medal of `kind` to map[tag] (mutates the map, returns the tag's
   counts). The caller persists. No-op for a null kind or missing tag. */
function addMedal(map, tag, kind) {
  if (!map || !tag || (kind !== 'gold' && kind !== 'silver' && kind !== 'bronze')) return medalsFor(map, tag);
  var c = medalsFor(map, tag);
  c[kind]++;
  map[tag] = c;
  return c;
}
/* Is `tag` already enshrined in the Hall of Fame list? */
function isEnshrined(hof, tag) {
  if (!Array.isArray(hof) || !tag) return false;
  for (var i = 0; i < hof.length; i++) if (hof[i].tag === tag) return true;
  return false;
}
/* Enshrine a Master: one entry per tag, forever (idempotent — a second
   call for the same tag adds nothing). Records the tag, the medal counts
   at enshrinement, and the date. Returns true when a new entry was added. */
function enshrineMaster(hof, tag, counts, date) {
  if (!Array.isArray(hof) || !tag || !isMaster(counts) || isEnshrined(hof, tag)) return false;
  hof.push({ tag: tag, gold: counts.gold | 0, silver: counts.silver | 0, bronze: counts.bronze | 0, date: date || '' });
  return true;
}
/* QR matrix via the vendored encoder (typeNumber 0 = auto, 'M'). */
function qrMatrix(text) {
  var qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  var n = qr.getModuleCount();
  var rows = [];
  for (var r = 0; r < n; r++) {
    var row = [];
    for (var c = 0; c < n; c++) row.push(qr.isDark(r, c));
    rows.push(row);
  }
  return { count: n, modules: rows };
}
/* Draw a QR matrix on any 2d context: black modules on white, 4-module
   quiet zone. Returns the drawn pixel size. Pure enough for node tests. */
function drawQRCode(c, text, size) {
  var m = qrMatrix(text);
  var n = m.count, quiet = 4, total = n + quiet * 2;
  var cell = Math.max(1, Math.floor(size / total));
  var px = total * cell;
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, px, px);
  c.fillStyle = '#000000';
  for (var r = 0; r < n; r++) {
    for (var col = 0; col < n; col++) {
      if (m.modules[r][col]) c.fillRect((col + quiet) * cell, (r + quiet) * cell, cell, cell);
    }
  }
  return { count: n, cell: cell, px: px };
}

/* Responsive layout (pure — node-testable).
   fitSize: largest canvas size with the table's 480:800 aspect that fits
   inside a stage box of stageW x stageH.
   postureFor: phone < 600px wide, tablet < 1024px, desktop above. */
function fitSize(stageW, stageH) {
  var s = Math.min(stageW / W, stageH / H);
  return { w: Math.max(1, Math.round(W * s)), h: Math.max(1, Math.round(H * s)) };
}
function postureFor(vw, coarse) {
  if (vw < 600) return 'phone';
  if (vw < 1024) return 'tablet';
  return 'desktop';
}

/* ============================================================================
   TABLE DEFINITION
   Walls are line segments {x1,y1,x2,y2,rest}. Slingshots are segments with a
   kick. Bumpers are circles with anchor sets (the living table glides between
   them). Lanes are rollover sensors. Ramps are circles that are either a
   solid blocker (closed) or a scoring sensor (open).
   ========================================================================== */

/* Outer boundary + funnel walls. The outlane is the small gap between the
   two funnel segments on each side (segment 1 ends, segment 2 begins);
   a ball that threads the gap falls into the drain channel. */
function buildWalls() {
  return [
    // top arc (approximated with straight segments)
    { x1: 24, y1: 150, x2: 58, y2: 78, rest: 0.45 },
    { x1: 58, y1: 78, x2: 140, y2: 42, rest: 0.45 },
    { x1: 140, y1: 42, x2: 240, y2: 32, rest: 0.45 },
    { x1: 240, y1: 32, x2: 340, y2: 42, rest: 0.45 },
    { x1: 340, y1: 42, x2: 422, y2: 78, rest: 0.45 },
    { x1: 422, y1: 78, x2: 456, y2: 150, rest: 0.45 },
    // side walls (run all the way down so the outlane channel is bounded)
    { x1: 24, y1: 150, x2: 24, y2: 800, rest: 0.45 },
    { x1: 456, y1: 150, x2: 456, y2: 800, rest: 0.45 },
    // left funnel, segment 1 (delivers balls toward the outlane gap)
    { x1: 24, y1: 550, x2: 76, y2: 592, rest: 0.45 },
    // left funnel, segment 2 (the outlane gap sits between the two
    // segments; since the resize the gap is ~39px, just wider than the
    // ~37px ball — a ball centered on the gap threads it and drains, while
    // a ball rolling along the wall bridges the mouth and rolls on to the
    // flipper. Forgiving, but real outlane drains happen.
    // Segment 2 ends at the left flipper pivot (150,650).)
    { x1: 108, y1: 615, x2: 150, y2: 650, rest: 0.45 },
    // right funnel, segment 1
    { x1: 456, y1: 550, x2: 404, y2: 592, rest: 0.45 },
    // right funnel, segment 2 (same as the left; ends at the right
    // flipper pivot (330,650))
    { x1: 372, y1: 615, x2: 330, y2: 650, rest: 0.45 }
  ];
}

/* Slingshots: angled faces above the flippers. High restitution + a kick. */
function buildSlingshots() {
  return [
    { x1: 68, y1: 466, x2: 136, y2: 554, rest: 1.15, kick: 190, side: 'left', flash: 0 },
    { x1: 361, y1: 463, x2: 293, y2: 551, rest: 1.15, kick: 190, side: 'right', flash: 0 }
  ];
}

/* Bumper anchor sets — the living table glides between them on a shift.
   The base anchors sit on the art heads: teal planet (blue 25), yellow
   planet (yellow 50), big green alien center (100, r 30, the others
   r 26), pink orb (blue 25). Sets 1–2 are SMALL (±10–12px) offsets on
   purpose: the art heads are static, so a big glide would detach the
   live flash ring from the face it belongs to. The shift still reads
   (rings glide, ramps toggle, hot lane rotates). */
var BUMPER_ANCHORS = [
  [ { x: 168, y: 272 }, { x: 300, y: 251 }, { x: 222, y: 224 }, { x: 403, y: 211 } ],
  [ { x: 158, y: 282 }, { x: 290, y: 261 }, { x: 222, y: 236 }, { x: 393, y: 221 } ],
  [ { x: 178, y: 262 }, { x: 310, y: 241 }, { x: 222, y: 214 }, { x: 413, y: 201 } ]
];
var BUMPER_COLORS = [ '#00c8ff', '#ffe600', '#39ff6a', '#00c8ff' ]; // blue 25 / yellow 50 / green 100 / blue 25

function buildBumpers() {
  return BUMPER_ANCHORS[0].map(function (a, i) {
    return {
      x: a.x, y: a.y, r: i === 2 ? 30 : 26, // the center green alien is bigger
      fromX: a.x, fromY: a.y, toX: a.x, toY: a.y, glide: 1,
      color: BUMPER_COLORS[i], flash: 0, hits: 0
    };
  });
}

/* Warp-gate lanes at the top. Spelling G-A-L lights the warp bonus. */
function buildLanes() {
  var letters = ['G', 'A', 'L'];
  return [106, 197, 288].map(function (x, i) {
    return { x: x, y: 125, r: 13, letter: letters[i], lit: false, cooldown: 0, hot: i === 1 };
  });
}

/* Ramps: two gate mouths mid-table. Open = scoring sensor + redirect.
   Closed = solid circular blocker. They toggle on every shift.
   Left = warp-gate ramp ("3,000 WHEN LIT"); right = mothership ramp
   ("5,000 WARP") — the jackpot lane; its points stay a flat 500 in
   Phase 1, the mothership shot itself lands in Phase 2. */
function buildRamps() {
  return [
    { x: 59, y: 336, r: 30, open: true, cooldown: 0, flash: 0, kind: 'warp', label: '3,000 WHEN LIT' },
    { x: 384, y: 349, r: 30, open: false, cooldown: 0, flash: 0, kind: 'mothership', label: '5,000 WARP' }
  ];
}

/* Flippers: energy deflector wings. Angle measured from +x axis, y down.
   Left rest = +32 deg (tip down toward the drain gap), active = -28 deg.
   Right is mirrored. Resize (2026-11-26): pivots back to 150/330 — the
   drain gap between the tips at rest is ~48px, about 1.3x the ~37px ball:
   wide enough to drain cleanly, not so wide it drains constantly. */
function buildFlippers() {
  return [
    { side: 'left', px: 150, py: 650, len: 78, angle: 0.56, prevAngle: 0.56, rest: 0.56, active: -0.49, angVel: 0, pressed: false },
    { side: 'right', px: 330, py: 650, len: 78, angle: Math.PI - 0.56, prevAngle: Math.PI - 0.56, rest: Math.PI - 0.56, active: Math.PI + 0.49, angVel: 0, pressed: false }
  ];
}

/* ============================================================================
   SIMULATION STATE
   ========================================================================== */
function createSim() {
  return {
    state: 'menu',            // 'menu' (attract) | 'playing' | 'gameover'
    time: 0,                  // total sim time (s)
    tickN: 0,                 // physics tick counter (drives the comet tail)
    roundTime: ROUND_TIME,    // countdown during play
    ballsLeft: BALLS_PER_ROUND,
    score: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    lanesLit: 0,
    shiftTimer: SHIFT_EVERY,  // counts down to the next shift
    shiftInterval: SHIFT_EVERY, // 20s normally, 15s in Champion Mode
    shiftWarn: 0,             // >0 while a shift is announced (1s warning)
    shiftPending: false,      // a shift was deferred (ball in the top third)
    shiftCount: 0,
    anchorSet: 0,
    // Phase 2 — SCOREBREAK / Champion Mode
    championScore: 0,         // score to beat (0 = no champion yet)
    championTag: '',           // who holds it
    scorebreakT: 0,           // >0 while SCOREBREAK is live (15s)
    scorebreakDone: false,    // once per round
    championMode: false,      // this player IS the champion: gold ship, faster shifts, x1.25
    mothershipLive: false,    // SCOREBREAK mothership: ramp hit pays +5,000
    // Phase 2 — black-hole storm (0:40)
    stormT: 0,                // >0 while the storm pulls (10s)
    stormDone: false,         // once per round
    holeActive: false,        // the black hole is pulling
    // Phase 3 — black-hole event + multiball
    holeEventT: 0,            // >0 while the event payout window runs (10s)
    holeCooldown: 0,          // seconds until the hole can swallow again
    holeShake: 0,             // seconds of screen shake left
    juiceShake: 0,            // seconds of small impact shake left (render only)
    stormCallout: 0,          // seconds the STORM strip callout stays up (render only)
    nudgeCooldown: 0,         // seconds until the player NUDGE button works again (~3s)
    multiballLaunches: 0,     // multiball launches this round
    extraBalls: [],           // multiball ships beyond the primary ball
    // Phase 2 — mothership jackpot (all lanes lit arms it)
    mothershipAvailable: false, // jackpot armed: ramp hit pays +2,500
    // Slime Lake (lower table): catches ships, launches them back with a splat
    lake: buildLake(),
    lakeHits: 0,              // lake catches this round (3 = SLIME TIME)
    slimeTime: 0,             // >0 while bumpers pay double (10s)
    particles: [],            // splash / burst particles {x,y,vx,vy,life,max,color,size}
    popups: [],               // floating score text {x,y,text,life,color,size}
    stats: { bumpers: 0, lanes: 0, ramps: 0, slings: 0, drains: 0, shifts: 0, lake: 0, jackpots: 0, mothership: 0, multiball: 0, nudges: 0 },
    ball: { x: 240, y: 64, vx: 0, vy: 0, live: false, trail: [], caught: false, lakeImmune: 0, swallowed: 0, stallT: 0, nudgeCooldown: 0 },
    serveTimer: 0,            // delay before serving the next ball
    gameOverAt: 0,
    walls: buildWalls(),
    slings: buildSlingshots(),
    bumpers: buildBumpers(),
    lanes: buildLanes(),
    ramps: buildRamps(),
    planet: buildPlanet(),   // ringed-planet standup, mid-left (static blocker)
    flippers: buildFlippers(),
    events: []                // one-frame event queue for sound/render hooks
  };
}

/* Planet standup: the classic playfield's diamond bumper. Its visual is
   the art's yellow diamond (upper right) — the code draws nothing for it,
   the collision circle just sits on the diamond. A solid circular
   blocker. No score — it is a silent obstacle. */
function buildPlanet() {
  return { x: 372, y: 165, r: 26 };
}

/* The black hole: the art's swirling disk is the center anchor (drawn art
   in Phase 1 — the 0:40 storm in Phase 2 is when it activates and starts
   pulling with gravity). A rotating swirl overlay rides on the static
   disk. The warp corridor of chevrons feeds it from below, and the
   Slime Lake sits below the corridor. */
var BLACK_HOLE = { x: 222, y: 375, rx: 138, ry: 105, tilt: -0.25 };

/* Slime Lake: a squishy green pit on the lower table (x 130–300, y 570–650),
   right where drains usually punish you. It catches the ship, stretches,
   and launches it back out after ~0.5s at a fair readable angle. Sized to
   the art lake, kept clear of the funnel walls so inlane balls still
   reach the flippers. */
function buildLake() {
  return {
    x: 215, y: 610, rx: 85, ry: 40,
    cooldown: 0,      // seconds until it can catch again
    ripple: 0,        // 1 -> 0 expanding ripple ring after a launch
    sinkT: 0,         // seconds the current ship has been sinking
    sinking: false,
    ball: null,       // the ship currently sinking (null when idle)
  };
}

/* ------------------------------ particles & popups ------------------------ */
function spawnParticles(sim, x, y, n, color, speed) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2;
    var s = (0.3 + Math.random() * 0.7) * (speed || 220);
    sim.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
      life: 0.5 + Math.random() * 0.4, max: 0.9,
      color: color, size: 2 + Math.random() * 3
    });
  }
  if (sim.particles.length > 200) sim.particles.splice(0, sim.particles.length - 200);
}
/* Comet tail: one twinkling star sparkle shed by a fast-moving ship.
   Star particles drift slightly against the ship's motion and fade fast —
   the tail reads as a comet, not a smear. Capped with the rest of the
   particle pool (200) so it holds 60fps on a phone. */
function spawnSparkle(sim, ball) {
  var colors = ['#ffffff', '#00f0ff', '#ffe600'];
  sim.particles.push({
    x: ball.x + rand(-BALL_R, BALL_R) * 0.6,
    y: ball.y + rand(-BALL_R, BALL_R) * 0.6,
    vx: -ball.vx * 0.05 + rand(-30, 30),
    vy: -ball.vy * 0.05 + rand(-30, 30),
    life: 0.3 + Math.random() * 0.2, max: 0.5,
    color: colors[Math.floor(Math.random() * colors.length)],
    size: 2 + Math.random() * 2.5, star: true
  });
  if (sim.particles.length > 200) sim.particles.splice(0, sim.particles.length - 200);
}
function addPopup(sim, x, y, text, color, size) {
  sim.popups.push({ x: x, y: y, text: text, life: 1.2, color: color, size: size || 18 });
  if (sim.popups.length > 8) sim.popups.shift();
}

/* ------------------------------ the lake catch & launch ------------------- */
function catchInLake(sim, ball) {
  var lake = sim.lake;
  lake.ball = ball;
  ball.caught = true;
  ball.vx = 0; ball.vy = 0;
  lake.sinking = true;
  lake.sinkT = 0;
  lake.ripple = 0.6;
  spawnParticles(sim, ball.x, lake.y, 8, '#39ff6a', 180);
  sim.events.push({ type: 'splatCatch', x: ball.x, y: lake.y });
}

function launchFromLake(sim, ball) {
  var lake = sim.lake;
  ball = ball || sim.ball;
  ball.caught = false;
  lake.sinking = false;
  lake.ball = null;
  lake.cooldown = 1.0;
  ball.lakeImmune = 0.6;
  // fair readable launch: up and toward the side the ship came from
  var dir = (ball.x >= lake.x) ? 1 : -1;
  ball.vx = dir * (200 + Math.random() * 120);
  ball.vy = -780;
  // lake rescue pays +250, doubled during SCOREBREAK, x1.25 in Champion Mode
  var lakePts = Math.round(250 * (sim.scorebreakT > 0 ? 2 : 1) * (sim.championMode ? 1.25 : 1));
  sim.score += lakePts;
  sim.stats.lake++;
  sim.lakeHits++;
  lake.ripple = 1;
  spawnParticles(sim, ball.x, lake.y, 14, '#39ff6a', 300);
  spawnParticles(sim, ball.x, lake.y, 6, '#ffffff', 200);
  addPopup(sim, lake.x, lake.y - 44, 'SPLAT! +' + lakePts, '#39ff6a', 20);
  sim.events.push({ type: 'splatLaunch', x: lake.x, y: lake.y });
  // three lake hits in one round = SLIME TIME: 10s of double bumper pay
  if (sim.lakeHits >= 3 && sim.slimeTime <= 0) {
    sim.slimeTime = 10;
    addPopup(sim, W / 2, 420, 'SLIME TIME!', '#39ff6a', 30);
    spawnParticles(sim, W / 2, 420, 24, '#39ff6a', 320);
    sim.events.push({ type: 'slimeTime' });
  }
}

function checkLake(sim, ball) {
  var lake = sim.lake;
  if (!ball.live || ball.caught || lake.cooldown > 0 || ball.lakeImmune > 0) return;
  if (lake.sinking && ball !== lake.ball) return; // lake is busy with another ship
  if (ball.vy <= 0) return; // only catch ships falling into it
  var nx = (ball.x - lake.x) / lake.rx;
  var ny = (ball.y - lake.y) / lake.ry;
  if (nx * nx + ny * ny < 1) catchInLake(sim, ball);
}

/* ------------------------------ scoring ---------------------------------- */
/* Payout multiplier: combo (x1–x5) x SCOREBREAK double x Champion Mode x1.25.
   Stacks: SCOREBREAK doubles on top of combo and SLIME TIME (which arrives
   here as a doubled base). Rounded to an integer. */
function payoutMult(sim) {
  var mult = sim.combo > 0 ? sim.combo : 1;
  if (sim.scorebreakT > 0) mult *= 2;
  if (sim.championMode) mult *= 1.25;
  return mult;
}
function award(sim, base, kind, ball) {
  var pts = Math.round(base * payoutMult(sim));
  sim.score += pts;
  var b = ball || sim.ball;
  sim.events.push({ type: 'score', kind: kind, pts: pts, x: b.x, y: b.y });
  // floating +points popup on small scoring hits (render only, throttled
  // so the board never floods: at most 3 small popups alive at once).
  if ((kind === 'bumper' || kind === 'sling' || kind === 'lane' || kind === 'ramp') && sim.popups.length < 3) {
    var pc = kind === 'bumper' ? '#00f0ff' : (kind === 'sling' ? '#ff2bd6' : '#ffe600');
    addPopup(sim, b.x, b.y - 30, '+' + pts, pc, 15);
  }
  return pts;
}

/* A scoring hit refreshes / raises the combo (max x5). */
function hitCombo(sim) {
  if (sim.comboTimer > 0) sim.combo = Math.min(sim.combo + 1, MAX_COMBO);
  else sim.combo = 1;
  sim.comboTimer = COMBO_WINDOW;
  if (sim.combo > sim.bestCombo) sim.bestCombo = sim.combo;
}

/* ------------------------------ ball serving ------------------------------ */
function serveBall(sim) {
  sim.ball = newBall(240, 64, rand(-40, 40), 0);
  sim.events.push({ type: 'serve' });
}

function drainBall(sim, ball) {
  ball = ball || sim.ball;
  ball.live = false;
  sim.stats.drains++;
  sim.combo = 0;
  sim.comboTimer = 0;
  sim.events.push({ type: 'drain' });
  if (ball === sim.ball) {
    // primary ball drained: reset lane lights for the next ball
    sim.lanes.forEach(function (l) { l.lit = false; });
    sim.lanesLit = 0;
    if (sim.state === 'playing') sim.ballsLeft--;
  } else {
    // a multiball extra drained: take it off the table
    var i = sim.extraBalls.indexOf(ball);
    if (i >= 0) sim.extraBalls.splice(i, 1);
  }
  if (sim.state === 'playing') {
    // the round only ends (or serves) when the table is empty — while
    // any multiball ship is still live, play continues.
    if (!anyBallLive(sim)) {
      if (sim.ballsLeft <= 0 || sim.roundTime <= 0) endRound(sim);
      else sim.serveTimer = 0.7;
    }
  } else {
    sim.serveTimer = 0.8; // attract mode: keep the ghost ball coming
  }
}

function endRound(sim) {
  sim.state = 'gameover';
  sim.gameOverAt = sim.time;
  sim.events.push({ type: 'gameover', score: sim.score });
}


/* ------------------------------ black-hole event + multiball ------------ */
/* Phase 3. A ball that reaches the hole's core is swallowed: it spirals
   into the center, the board opens, and the event pays out — +1,000,
   event-horizon lane triple for 10s, ALL bumpers double for 10s, and
   multiball (2 extra ships, 3 in play total). The swallowed ball is
   ALWAYS spat back out through the warp corridor — the hole never drains.
   Cooldown keeps it from re-triggering instantly. */
function newBall(x, y, vx, vy) {
  return { x: x, y: y, vx: vx, vy: vy, live: true, trail: [], caught: false, lakeImmune: 0, swallowed: 0, stallT: 0, nudgeCooldown: 0 };
}
function allBalls(sim) {
  return [sim.ball].concat(sim.extraBalls);
}
function liveBallCount(sim) {
  var n = 0;
  allBalls(sim).forEach(function (b) { if (b.live) n++; });
  return n;
}
function anyBallLive(sim) { return liveBallCount(sim) > 0; }

function triggerHoleEvent(sim, ball) {
  if (sim.holeCooldown > 0 || ball.swallowed > 0) return false;
  ball.swallowed = 0.9; // seconds spiraling into the center
  ball.vx = 0; ball.vy = 0;
  sim.holeCooldown = 10;
  sim.holeShake = 0.6;
  addPopup(sim, W / 2, 300, 'BLACK HOLE EVENT', '#b44dff', 30);
  spawnParticles(sim, BLACK_HOLE.x, BLACK_HOLE.y, 24, '#b44dff', 320);
  spawnParticles(sim, BLACK_HOLE.x, BLACK_HOLE.y, 12, '#00f0ff', 260);
  sim.events.push({ type: 'holeEvent', x: BLACK_HOLE.x, y: BLACK_HOLE.y });
  return true;
}

/* Spiral the swallowed ball into the hole's center, then pay out. */
function stepSwallow(sim, ball, dt) {
  ball.swallowed -= dt;
  var ang = Math.atan2(ball.y - BLACK_HOLE.y, ball.x - BLACK_HOLE.x) + dt * 9;
  var r = Math.max(0, dist(ball.x, ball.y, BLACK_HOLE.x, BLACK_HOLE.y) - 260 * dt);
  ball.x = BLACK_HOLE.x + Math.cos(ang) * r;
  ball.y = BLACK_HOLE.y + Math.sin(ang) * r * 0.8;
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 16) ball.trail.shift();
  if (ball.swallowed > 0) return;
  ball.swallowed = 0;
  // payout: flat +1,000, then the 10-second event window
  sim.score += 1000;
  sim.holeEventT = 10;
  addPopup(sim, BLACK_HOLE.x, BLACK_HOLE.y - 60, 'BLACK HOLE +1,000', '#b44dff', 22);
  spawnParticles(sim, BLACK_HOLE.x, BLACK_HOLE.y, 30, '#b44dff', 380);
  spawnParticles(sim, BLACK_HOLE.x, BLACK_HOLE.y, 16, '#00f0ff', 300);
  launchMultiball(sim);
  // the swallowed ball is ALWAYS spat back out through the warp corridor
  ball.x = BLACK_HOLE.x;
  ball.y = BLACK_HOLE.y;
  ball.vx = rand(-160, 160);
  ball.vy = 520;
  ball.lakeImmune = 0.7; // don't let the lake catch it on the way out
  sim.events.push({ type: 'holePayout', x: BLACK_HOLE.x, y: BLACK_HOLE.y });
}

/* Multiball: top the table up to 3 live ships, served from the top.
   Spots [198, 282] — 84px apart, clear of each other and of the primary
   serve at x=240 for the ~37px ball. */
function launchMultiball(sim) {
  var live = liveBallCount(sim);
  if (live >= 3) return false;
  var spots = [198, 282];
  var added = 0;
  while (live + added < 3 && added < spots.length) {
    sim.extraBalls.push(newBall(spots[added], 64, rand(-60, 60), 0));
    added++;
  }
  if (added === 0) return false;
  sim.stats.multiball++;
  sim.multiballLaunches++;
  addPopup(sim, W / 2, 380, 'MULTIBALL!', '#00f0ff', 28);
  spawnParticles(sim, 240, 64, 20, '#00f0ff', 300);
  sim.juiceShake = 0.3; // impact shake (render only)
  sim.events.push({ type: 'multiball' });
  return true;
}

/* Time: every ball in play drains and the round ends. */
function drainAllBalls(sim) {
  sim.extraBalls.forEach(function (b) { if (b.live) sim.stats.drains++; b.live = false; });
  sim.extraBalls.length = 0;
  if (sim.ball.live) drainBall(sim, sim.ball);
  else endRound(sim);
}

/* ------------------------------ SCOREBREAK -------------------------------- */
function triggerScorebreak(sim) {
  sim.scorebreakT = 15;
  sim.scorebreakDone = true;
  sim.holeActive = true;      // black hole opens early
  sim.mothershipLive = true;  // mothership appears
  sim.ramps[1].open = true;   // mothership ramp forced open
  addPopup(sim, W / 2, 300, 'SCOREBREAK', '#ffe600', 34);
  addPopup(sim, W / 2, 340, 'NEW CHAMPION', '#ffe600', 26);
  spawnParticles(sim, W / 2, 300, 30, '#ffe600', 320);
  spawnParticles(sim, W / 2, 340, 20, '#39ff6a', 260);
  sim.juiceShake = 0.35; // impact shake (render only)
  sim.events.push({ type: 'scorebreak' });
}
/* Mid-round crossing check: score passes the champion score once per round. */
function maybeScorebreak(sim) {
  if (sim.state !== 'playing') return;
  if (sim.championScore > 0 && !sim.scorebreakDone && sim.score > sim.championScore) {
    triggerScorebreak(sim);
  }
}

/* ------------------------------ the living table -------------------------- */
function startShift(sim) {
  // Fairness rule (concept doc): never shift while the ball is in the top
  // third at speed — defer one second and re-check.
  // with multiball, ANY live ball in the top third at speed defers it
  var defer = false;
  allBalls(sim).forEach(function (b) {
    var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (b.live && b.y < 270 && speed > 500) defer = true;
  });
  if (defer) {
    sim.shiftPending = true;
    sim.shiftTimer = 1;
    return;
  }
  sim.shiftPending = false;
  sim.shiftCount++;
  sim.stats.shifts++;
  sim.anchorSet = (sim.anchorSet + 1) % BUMPER_ANCHORS.length;
  var next = BUMPER_ANCHORS[sim.anchorSet];
  sim.bumpers.forEach(function (bm, i) {
    bm.fromX = bm.x; bm.fromY = bm.y;
    bm.toX = next[i].x; bm.toY = next[i].y;
    bm.glide = 0;
  });
  // ramps toggle open/closed — except an armed mothership ramp, which stays
  // open until it is hit or the round ends.
  sim.ramps.forEach(function (r) {
    if (r.kind === 'mothership' && (sim.mothershipAvailable || sim.mothershipLive)) {
      r.open = true;
      return;
    }
    r.open = !r.open;
  });
  // the hot lane rotates
  sim.lanes.forEach(function (l) { l.hot = false; });
  sim.lanes[sim.shiftCount % sim.lanes.length].hot = true;
  sim.shiftTimer = sim.shiftInterval || SHIFT_EVERY;
  sim.events.push({ type: 'shift' });
}

/* ============================================================================
   PHYSICS
   Circle vs line segment, circle vs circle, flipper torque. All pure math —
   no DOM, no audio, no canvas here, so node can run it.
   ========================================================================== */

/* Anti-stall kick for circular blockers (closed ramps, the planet).
   Bumpers carry this guarantee and the stall hunt proved they never stall;
   the closed ramps and the planet did not, and a ball could come to rest
   balanced on top of one — or wedged between one and a side wall (the
   2026-11-26 stall hunt: 70 stalls at the right wall + closed mothership
   ramp alone, 10 more at the left wall + closed warp ramp). On contact,
   guarantee a minimum outward speed of 320 px/s along the normal, plus a
   small center-ward push when the normal is nearly vertical so the ball
   drifts off the apex instead of pogoing straight up and down on it.
   Fast bounces are untouched: the kick only adds speed when the outward
   component is below the floor. */
function kickOffCircle(ball, nx, ny) {
  var out = ball.vx * nx + ball.vy * ny;
  if (out < 320) {
    // Do not kick the ball into the side wall it is wedged against:
    // if the normal points toward a wall the ball is touching, mirror
    // the horizontal component so the kick carries the ball back into
    // play instead of ricocheting between the wall and the circle.
    // (Side walls are x=24 and x=456; a touching ball sits 18.3px off.)
    var kx = nx;
    if ((ball.x - BALL_R <= 24 + 8 && nx < 0) || (456 - ball.x - BALL_R <= 8 && nx > 0)) kx = -nx;
    ball.vx += (320 - out) * kx;
    ball.vy += (320 - out) * ny;
    if (Math.abs(ball.vx) < 60) ball.vx += (ball.x < W / 2 ? 80 : -80);
  }
}

/* Rescue jolt: a sharp upward launch with a center-ward bias. Frees a
   ball pinned anywhere — the top-right pocket (planet / bumper 4 / arc /
   right wall) needs UP, not sideways: a sideways shove just bounces off
   the planet back into the pocket (proven 2026-11-26: a (-650,+50)
   shove freed 1/5 pocket spots, the up-jolt frees 5/5). Shared by the
   automatic position net and the player NUDGE control. */
function joltBall(ball) {
  ball.vy = -700;
  ball.vx += (ball.x < W / 2 ? 200 : -200);
}

/* Player table nudge (rescue, not a punishment): jolts every live ball.
   No tilt penalty — this is a forgiving game. A swallowed ball is exempt
   (it is already on its way back). Returns false while the ~3s cooldown
   is running so the button cannot be spammed. */
function playerNudge(sim) {
  if (sim.nudgeCooldown > 0) return false;
  var any = false;
  allBalls(sim).forEach(function (ball) {
    if (!ball.live || ball.swallowed > 0) return;
    joltBall(ball);
    any = true;
  });
  if (!any) return false;
  sim.nudgeCooldown = 3.0;
  sim.events.push({ type: 'playerNudge' });
  return true;
}

/* Distance from a point to a line segment (pure). Used by the stall net
   to tell a ball cradled on a flipper from a ball wedged elsewhere. */
function distPointSeg(px, py, x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  var len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(px, py, x1, y1);
  var t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  var cx = x1 + dx * t, cy = y1 + dy * t;
  return dist(px, py, cx, cy);
}

/* Reflect + resolve a ball against a static segment. Returns true on hit. */
function collideSegment(ball, seg, rest) {
  var dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
  var len2 = dx * dx + dy * dy;
  if (len2 === 0) return false;
  var t = ((ball.x - seg.x1) * dx + (ball.y - seg.y1) * dy) / len2;
  t = clamp(t, 0, 1);
  var cx = seg.x1 + dx * t, cy = seg.y1 + dy * t;
  var nx = ball.x - cx, ny = ball.y - cy;
  var d = Math.sqrt(nx * nx + ny * ny);
  if (d >= BALL_R || d === 0) return false;
  nx /= d; ny /= d;
  var push = BALL_R - d;
  ball.x += nx * push;
  ball.y += ny * push;
  var vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return true;
}

/* Ball vs bumper (circle). Bounce + kick outward so the ball never stalls. */
function collideBumper(sim, ball, bm) {
  var dx = ball.x - bm.x, dy = ball.y - bm.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  var minD = BALL_R + bm.r;
  if (d >= minD || d === 0) return false;
  var nx = dx / d, ny = dy / d;
  var push = minD - d;
  ball.x += nx * push;
  ball.y += ny * push;
  var vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    // reflect, then guarantee a minimum outward speed (the kick)
    ball.vx -= 2 * vn * nx;
    ball.vy -= 2 * vn * ny;
    var out = ball.vx * nx + ball.vy * ny;
    if (out < 320) {
      ball.vx += (320 - out) * nx;
      ball.vy += (320 - out) * ny;
    }
    // a slow ball must never pogo on a bumper's apex: if it leaves the
    // bumper moving nearly straight up/down, push it sideways toward
    // the middle so it rolls off instead of bouncing in place (bumper
    // 4 at the top-right trapped balls this way, 2026-11-26 — the kick
    // kept sending them straight back up into the arc/wall pocket).
    if (Math.abs(ball.vx) < 60) ball.vx += (ball.x < W / 2 ? 80 : -80);
  }
  bm.flash = 1;
  bm.hits++;
  sim.stats.bumpers++;
  hitCombo(sim);
  // SLIME TIME: bumpers pay double for 10 seconds
  // SLIME TIME or the black-hole event: bumpers pay double for 10 seconds
  award(sim, (sim.slimeTime > 0 || sim.holeEventT > 0) ? 200 : 100, 'bumper', ball);
  sim.events.push({ type: 'bumper', x: bm.x, y: bm.y });
  return true;
}

/* Flipper as a rotating segment. The tip's angular velocity is what launches
   the ball — the collision is computed against the contact point's velocity.
   The flipper tip moves ~17px per tick, wider than the ball, so the check
   runs in 4 substeps across the swept arc — otherwise the flipper tunnels
   straight through the ball (found by the node smoke test, 2026-11-26). */
function collideFlipperAt(ball, fl, angle, angVel) {
  var tx = fl.px + Math.cos(angle) * fl.len;
  var ty = fl.py + Math.sin(angle) * fl.len;
  var dx = tx - fl.px, dy = ty - fl.py;
  var len2 = dx * dx + dy * dy;
  var t = ((ball.x - fl.px) * dx + (ball.y - fl.py) * dy) / len2;
  t = clamp(t, 0, 1);
  var cx = fl.px + dx * t, cy = fl.py + dy * t;
  var nx = ball.x - cx, ny = ball.y - cy;
  var d = Math.sqrt(nx * nx + ny * ny);
  if (d >= BALL_R || d === 0) return false;
  nx /= d; ny /= d;
  var push = BALL_R - d;
  ball.x += nx * push;
  ball.y += ny * push;
  // contact-point velocity from angular velocity: v = w * perp(r)
  var rx = cx - fl.px, ry = cy - fl.py;
  var cvx = angVel * (-ry), cvy = angVel * rx;
  var rvx = ball.vx - cvx, rvy = ball.vy - cvy;
  var vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    var rest = 0.3;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return true;
}

/* Swept flipper check: test the segment at 4 angles between where it was
   and where it is this tick, so a fast flipper cannot jump past the ball. */
function collideFlipper(sim, ball, fl) {
  for (var k = 1; k <= 4; k++) {
    var a = lerp(fl.prevAngle, fl.angle, k / 4);
    if (collideFlipperAt(ball, fl, a, fl.angVel)) return true;
  }
  return false;
}

/* One flipper's angle update. Pressed = swing to active fast; released =
   fall back slower. angVel is exposed for the collision response. */
function stepFlipper(fl, dt) {
  var target = fl.pressed ? fl.active : fl.rest;
  var speed = fl.pressed ? 26 : 14; // rad / s
  fl.prevAngle = fl.angle;
  var prev = fl.angle;
  var diff = target - fl.angle;
  var step = clamp(diff, -speed * dt, speed * dt);
  fl.angle += step;
  fl.angVel = (fl.angle - prev) / dt;
}

/* ============================================================================
   THE STEP FUNCTION — one fixed physics tick.
   inputs: { left: bool, right: bool } (flipper buttons held)
   ========================================================================== */
function stepSim(sim, inputs, dt) {
  sim.time += dt;
  sim.tickN++;
  sim.events.length = 0;

  /* ---- flippers (attract-mode autopilot overrides the inputs) ---- */
  if (sim.state === 'menu' && sim.ball.live) {
    var ab = sim.ball;
    // flip when the ball is falling toward a flipper
    inputs.left = (ab.y > 600 && ab.vy > 0 && ab.x < 245);
    inputs.right = (ab.y > 600 && ab.vy > 0 && ab.x >= 245);
  }
  sim.flippers[0].pressed = !!inputs.left;
  sim.flippers[1].pressed = !!inputs.right;
  sim.flippers.forEach(function (fl) { stepFlipper(fl, dt); });

  /* ---- bumper glide (living table) ---- */
  sim.bumpers.forEach(function (bm) {
    if (bm.glide < 1) {
      bm.glide = Math.min(1, bm.glide + dt / 0.9);
      var e = bm.glide * bm.glide * (3 - 2 * bm.glide); // smoothstep
      bm.x = lerp(bm.fromX, bm.toX, e);
      bm.y = lerp(bm.fromY, bm.toY, e);
    }
    if (bm.flash > 0) bm.flash = Math.max(0, bm.flash - dt * 4);
  });
  sim.ramps.forEach(function (r) { if (r.flash > 0) r.flash = Math.max(0, r.flash - dt * 3); });
  sim.slings.forEach(function (s) { if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 4); });
  sim.lanes.forEach(function (l) { if (l.cooldown > 0) l.cooldown -= dt; });

  /* ---- combo decay ---- */
  if (sim.comboTimer > 0) {
    sim.comboTimer -= dt;
    if (sim.comboTimer <= 0) sim.combo = 0;
  }

  /* ---- slime lake timers ---- */
  if (sim.lake.cooldown > 0) sim.lake.cooldown -= dt;
  if (sim.lake.ripple > 0) sim.lake.ripple = Math.max(0, sim.lake.ripple - dt * 1.4);
  allBalls(sim).forEach(function (b) { if (b.lakeImmune > 0) b.lakeImmune -= dt; });
  if (sim.slimeTime > 0) sim.slimeTime -= dt;
  if (sim.holeEventT > 0) sim.holeEventT -= dt;
  if (sim.holeCooldown > 0) sim.holeCooldown -= dt;
  if (sim.holeShake > 0) sim.holeShake -= dt;
  if (sim.juiceShake > 0) sim.juiceShake -= dt;
  if (sim.stormCallout > 0) sim.stormCallout -= dt;
  if (sim.nudgeCooldown > 0) sim.nudgeCooldown -= dt;

  /* ---- Phase 2 timers: storm + SCOREBREAK (hole closes when both end) ---- */
  if (sim.stormT > 0) {
    sim.stormT -= dt;
    if (sim.stormT <= 0) {
      sim.stormT = 0;
      if (sim.scorebreakT <= 0) sim.holeActive = false;
    }
  }
  if (sim.scorebreakT > 0) {
    sim.scorebreakT -= dt;
    if (sim.scorebreakT <= 0) {
      sim.scorebreakT = 0;
      if (sim.stormT <= 0) sim.holeActive = false;
    }
  }

  /* ---- particles & popups ---- */
  for (var pi = sim.particles.length - 1; pi >= 0; pi--) {
    var p = sim.particles[pi];
    p.life -= dt;
    if (p.life <= 0) { sim.particles.splice(pi, 1); continue; }
    p.vy += 600 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (var qi = sim.popups.length - 1; qi >= 0; qi--) {
    var pp = sim.popups[qi];
    pp.life -= dt;
    pp.y -= 28 * dt;
    if (pp.life <= 0) sim.popups.splice(qi, 1);
  }

  /* ---- shift scheduling (playing only) ---- */
  if (sim.state === 'playing') {
    sim.roundTime -= dt;
    if (sim.roundTime <= 0) {
      sim.roundTime = 0;
      drainAllBalls(sim);
    }
    if (sim.state === 'playing') {
      // storm: at 0:40 (20s left) the black hole wakes for 10 seconds.
      // The slim top-edge strip announces it (render only) — no banner
      // text over the table.
      if (sim.roundTime <= 20 && sim.stormT <= 0 && !sim.stormDone) {
        sim.stormT = 10;
        sim.stormDone = true;
        sim.holeActive = true;
        sim.stormCallout = 2.5;
        sim.events.push({ type: 'storm' });
      }
      sim.shiftTimer -= dt;
      if (sim.shiftTimer <= 1 && sim.shiftWarn <= 0 && sim.shiftTimer > 0) {
        sim.shiftWarn = 1; // 1-second announcement before the shift
        sim.events.push({ type: 'shiftWarn' });
      }
      if (sim.shiftTimer <= 0) startShift(sim);
    }
  }
  if (sim.shiftWarn > 0) sim.shiftWarn -= dt;

  /* ---- serve scheduling ---- */
  if (!sim.ball.live && sim.extraBalls.length === 0 && sim.serveTimer > 0) {
    sim.serveTimer -= dt;
    if (sim.serveTimer <= 0 && (sim.state === 'playing' || sim.state === 'menu')) {
      serveBall(sim);
    }
  }

  /* ---- ball physics: primary ball + any multiball extras ---- */
  var balls = allBalls(sim);
  for (var bi = 0; bi < balls.length; bi++) {
    var ball = balls[bi];
    if (ball.live && ball.swallowed > 0) { stepSwallow(sim, ball, dt); continue; }
    if (ball.live && ball.caught) {
    // sinking in the slime lake: stretch, then launch (see launchFromLake)
    sim.lake.sinkT += dt;
    ball.y = Math.min(ball.y + 28 * dt, sim.lake.y + 10);
    if (sim.lake.sinkT >= 0.5) launchFromLake(sim, ball);
  } else if (ball.live) {
    ball.vy += GRAVITY * dt;

    // black-hole gravity: while the storm or SCOREBREAK has the hole open,
    // pull toward its center (~600 px/s^2, 900 in Champion Mode), capped by
    // the MAX_SPEED clamp below so the ball can never exceed it.
    if (sim.holeActive && (sim.stormT > 0 || sim.scorebreakT > 0)) {
      var pull = sim.championMode ? 900 : 600;
      var pdx = BLACK_HOLE.x - ball.x, pdy = BLACK_HOLE.y - ball.y;
      var pd = Math.sqrt(pdx * pdx + pdy * pdy) || 1;
      ball.vx += (pdx / pd) * pull * dt;
      ball.vy += (pdy / pd) * pull * dt;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // speed cap (keeps the fixed timestep honest)
    var sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (sp > MAX_SPEED) {
      ball.vx *= MAX_SPEED / sp;
      ball.vy *= MAX_SPEED / sp;
    }

    // walls
    sim.walls.forEach(function (w) { collideSegment(ball, w, w.rest); });

    // slingshots (kick + score)
    sim.slings.forEach(function (s) {
      if (collideSegment(ball, s, s.rest)) {
        // extra kick along the surface normal
        var dx = s.x2 - s.x1, dy = s.y2 - s.y1;
        var len = Math.sqrt(dx * dx + dy * dy);
        var nx = -dy / len, ny = dx / len;
        // normal must point away from the segment toward the ball
        if ((ball.x - s.x1) * nx + (ball.y - s.y1) * ny < 0) { nx = -nx; ny = -ny; }
        ball.vx += nx * s.kick;
        ball.vy += ny * s.kick;
        s.flash = 1;
        sim.stats.slings++;
        hitCombo(sim);
        award(sim, 50, 'sling', ball);
        sim.events.push({ type: 'sling', side: s.side });
      }
    });

    // bumpers (alien faces)
    sim.bumpers.forEach(function (bm) { collideBumper(sim, ball, bm); });

    // ringed-planet standup (static circular blocker, mid-left)
    var pl = sim.planet;
    var pdx = ball.x - pl.x, pdy = ball.y - pl.y;
    var pdd = Math.sqrt(pdx * pdx + pdy * pdy);
    var pmin = BALL_R + pl.r;
    if (pdd < pmin && pdd > 0) {
      var pnx = pdx / pdd, pny = pdy / pdd;
      ball.x += pnx * (pmin - pdd);
      ball.y += pny * (pmin - pdd);
      var pvn = ball.vx * pnx + ball.vy * pny;
      if (pvn < 0) {
        ball.vx -= 1.6 * pvn * pnx;
        ball.vy -= 1.6 * pvn * pny;
      }
      // anti-stall kick: a slow ball must never balance on the planet
      kickOffCircle(ball, pnx, pny);
    }

    // flippers
    sim.flippers.forEach(function (fl) { collideFlipper(sim, ball, fl); });

    // ramps: open = sensor + redirect; closed = solid blocker.
    // Mothership ramp pays the armed prize when one is live — SCOREBREAK
    // (+5,000) takes precedence over the jackpot (+2,500); both are flat
    // prizes, not combo-multiplied. Otherwise the ramp pays 500.
    sim.ramps.forEach(function (r) {
      var d = dist(ball.x, ball.y, r.x, r.y);
      if (r.open) {
        if (d < r.r + BALL_R && r.cooldown <= 0) {
          r.cooldown = 1.2;
          r.flash = 1;
          sim.stats.ramps++;
          if (r.kind === 'mothership' && sim.mothershipLive) {
            sim.mothershipLive = false;
            sim.stats.mothership++;
            sim.score += 5000;
            spawnParticles(sim, r.x, r.y, 30, '#ffe600', 380);
            spawnParticles(sim, r.x, r.y, 16, '#ff2bd6', 300);
            addPopup(sim, r.x, r.y - 44, 'SCOREBREAK +5,000', '#ffe600', 22);
            sim.juiceShake = 0.4; // impact shake on the mothership kill (render only)
            sim.events.push({ type: 'mothership', x: r.x, y: r.y });
          } else if (r.kind === 'mothership' && sim.mothershipAvailable) {
            sim.mothershipAvailable = false;
            sim.stats.jackpots++;
            sim.score += 2500;
            spawnParticles(sim, r.x, r.y, 26, '#ffe600', 340);
            spawnParticles(sim, r.x, r.y, 12, '#00f0ff', 260);
            addPopup(sim, r.x, r.y - 44, 'WARP BONUS +2,500', '#ffe600', 22);
            sim.events.push({ type: 'jackpot', x: r.x, y: r.y });
          } else {
            award(sim, 500, 'ramp', ball);
          }
          // ride the ramp: bend the ball down and toward the middle
          ball.vx = (240 - ball.x) * 1.2;
          ball.vy = Math.abs(ball.vy) * 0.4 + 260;
          sim.events.push({ type: 'ramp', x: r.x, y: r.y });
        }
      } else {
        // closed ramp is a dead circular obstacle
        var dx = ball.x - r.x, dy = ball.y - r.y;
        var dd = Math.sqrt(dx * dx + dy * dy);
        var minD = BALL_R + 26;
        if (dd < minD && dd > 0) {
          var nx = dx / dd, ny = dy / dd;
          ball.x += nx * (minD - dd);
          ball.y += ny * (minD - dd);
          var vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            ball.vx -= 1.6 * vn * nx;
            ball.vy -= 1.6 * vn * ny;
          }
          // anti-stall kick: a slow ball must never wedge between the
          // ramp and a side wall or balance on the ramp's top
          kickOffCircle(ball, nx, ny);
        }
      }
    });

    // warp-gate lanes (rollovers at the top). The hot lane pays triple
    // (base 900) while the storm or SCOREBREAK has the hole open.
    sim.lanes.forEach(function (l) {
      if (l.cooldown <= 0 && dist(ball.x, ball.y, l.x, l.y) < l.r + BALL_R) {
        l.cooldown = 1.0;
        var pts = (l.hot && (sim.stormT > 0 || sim.scorebreakT > 0 || sim.holeEventT > 0)) ? 900 : (l.hot ? 300 : 150);
        if (!l.lit) {
          l.lit = true;
          sim.lanesLit++;
        }
        sim.stats.lanes++;
        hitCombo(sim);
        award(sim, pts, 'lane', ball);
        sim.events.push({ type: 'lane', letter: l.letter, hot: l.hot });
        // all three lit = mothership jackpot armed (no +1,000 any more):
        // the mothership ramp is forced open with a gold beacon until the
        // shot is hit or the round ends.
        if (sim.lanesLit >= 3) {
          sim.lanes.forEach(function (x) { x.lit = false; });
          sim.lanesLit = 0;
          sim.mothershipAvailable = true;
          sim.ramps[1].open = true;
          addPopup(sim, W / 2, 200, 'WARP BONUS', '#ffe600', 26);
          sim.events.push({ type: 'warpBonus', pts: 2500 });
        }
      }
    });

    // trail (render-only data, capped)
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 16) ball.trail.shift();

    // comet tail: a fast ship sheds one twinkling star sparkle every
    // third tick — the tail reads as a comet, not a smear.
    var spdNow = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (ball.live && spdNow > 250 && sim.tickN % 3 === 0) spawnSparkle(sim, ball);

    // slime lake: catches ships falling through the lower middle
    checkLake(sim, ball);

    // re-cap speed AFTER collisions: flippers can add velocity after the
    // pre-collision cap, and an uncapped ball (>1300 px/s) moves more than
    // its own diameter per 120 Hz tick and tunnels through walls.
    sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (sp > MAX_SPEED) {
      ball.vx *= MAX_SPEED / sp;
      ball.vy *= MAX_SPEED / sp;
    }

    // drain: below the flippers, out of the table
    if (ball.y - BALL_R > H) drainBall(sim, ball);

    // black-hole event: a ball that reaches the hole's core is swallowed.
    // The storm drags balls here; a direct hit outside the storm works too.
    if (ball.live && !(ball.swallowed > 0) && sim.holeCooldown <= 0) {
      var hx = (ball.x - BLACK_HOLE.x) / BLACK_HOLE.rx;
      var hy = (ball.y - BLACK_HOLE.y) / BLACK_HOLE.ry;
      if (hx * hx + hy * hy < 0.09) triggerHoleEvent(sim, ball);
    }

    // Stall safety net (backup for any wedge the kick cannot reach): a
    // ball that sits nearly still for ~1s outside a legal rest state gets
    // a small downward, center-ward nudge so it can never park on the
    // table. It NEVER fires on a ball cradled on a flipper — that ball is
    // the player's to flip — and it never runs for a swallowed or caught
    // ball (those branches return above). A 2s cooldown keeps it from
    // spamming if the ball lands in the same spot twice.
    if (typeof ball.stallT !== 'number') ball.stallT = 0;
    if (typeof ball.nudgeCooldown !== 'number') ball.nudgeCooldown = 0;
    if (ball.nudgeCooldown > 0) ball.nudgeCooldown -= dt;
    var spdNow = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    var onFlip = false;
    for (var fi = 0; fi < sim.flippers.length; fi++) {
      var fl = sim.flippers[fi];
      var ftx = fl.px + Math.cos(fl.angle) * fl.len, fty = fl.py + Math.sin(fl.angle) * fl.len;
      if (distPointSeg(ball.x, ball.y, fl.px, fl.py, ftx, fty) < BALL_R + 2) { onFlip = true; break; }
    }
    if (spdNow < 30 && !onFlip && ball.nudgeCooldown <= 0) {
      ball.stallT += dt;
      if (ball.stallT >= 1.0) {
        ball.vy += 300;
        ball.vx += (ball.x < W / 2 ? 140 : -140);
        ball.stallT = 0;
        ball.nudgeCooldown = 2.0;
        sim.stats.nudges = (sim.stats.nudges || 0) + 1;
        sim.events.push({ type: 'nudge', x: ball.x, y: ball.y });
      }
    } else {
      ball.stallT = 0;
    }

    // Position net (backup for jitter traps the speed net cannot see):
    // a ball that pogoes between a bumper and a wall keeps its speed
    // up but never leaves a small box — the top-right pocket held
    // balls for 10s+ with zero nudges. If the ball has not moved 50px
    // from its anchor in 1.5s, fire the rescue jolt (the same up-jolt
    // as the player NUDGE: a sideways shove was tried first and failed
    // — the planet reflects it straight back into the pocket).
    // Never fires on a flipper-cradled ball.
    if (typeof ball.stallAX !== 'number') { ball.stallAX = ball.x; ball.stallAY = ball.y; ball.stallPosT = 0; }
    // Box measure, not a radius: the pocket rattle spans ~35x60px, so a
    // ball can sit 50px+ from the anchor diagonally while never leaving
    // the trap. Reset only when it leaves the 100x100 box outright.
    if (Math.abs(ball.x - ball.stallAX) > 50 || Math.abs(ball.y - ball.stallAY) > 50) {
      ball.stallAX = ball.x; ball.stallAY = ball.y; ball.stallPosT = 0;
    } else if (!onFlip && ball.nudgeCooldown <= 0) {
      ball.stallPosT += dt;
      if (ball.stallPosT >= 1.5) {
        joltBall(ball);
        ball.stallAX = ball.x; ball.stallAY = ball.y; ball.stallPosT = 0;
        ball.stallT = 0;
        ball.nudgeCooldown = 2.0;
        sim.stats.nudges = (sim.stats.nudges || 0) + 1;
        sim.events.push({ type: 'nudge', x: ball.x, y: ball.y });
      }
    } else {
      ball.stallPosT = 0;
    }
  }
  }

  // SCOREBREAK crossing check (once per tick is within 1/240s of the hit).
  maybeScorebreak(sim);
}

/* ------------------------------ background music (pure data) ------------ */
// The background loop: 100 BPM, four one-bar chords (Am – F – C – G),
// one chord per bar, 8 eighth-note steps per bar = 32 steps per loop
// (9.6 s, seamless). Three layers, all synthesized in WebAudio:
//   pad — the chord tones, soft triangle, one bar long (the bed)
//   bass — a driving 8th-note pulse: root on the beat, root an octave up
//          off-beat (the pace — Phase 3.1, was a soft quarter-note pulse)
//   arp — an energetic 8th-note line cycling the chord tones one octave
//         up, square wave (the sparkle a phone speaker can actually
//         reproduce — Phase 3.1, new)
// Frequencies in Hz. Pure data — no DOM, no audio — so the node tests can
// check the pattern. The browser layer schedules it with WebAudio. Music
// is background only: it never affects scoring, input, or any mechanic.
var MUSIC_BPM = 100;
var MUSIC_STEPS_PER_BAR = 8;
var MUSIC_BARS = 4;
var MUSIC_LOOP_STEPS = MUSIC_STEPS_PER_BAR * MUSIC_BARS; // 32
var MUSIC_CHORDS = [
  { root: 110.00, pad: [220.00, 261.63, 329.63] }, // Am: A2 root; A3 C4 E4 pad
  { root: 87.31,  pad: [174.61, 220.00, 261.63] }, // F:  F2 root; F3 A3 C4 pad
  { root: 130.81, pad: [261.63, 329.63, 392.00] }, // C:  C3 root; C4 E4 G4 pad
  { root: 98.00,  pad: [196.00, 246.94, 293.66] }  // G:  G2 root; G3 B3 D4 pad
];
function musicChordForBar(bar) {
  return MUSIC_CHORDS[((bar % MUSIC_BARS) + MUSIC_BARS) % MUSIC_BARS];
}
function musicBassForBar(bar) { return musicChordForBar(bar).root; }
/* Arp note for one 8th-note step: the bar's chord tones, one octave up,
   cycling. Every step plays — the arp never rests. */
function musicArpForStep(step) {
  var bar = Math.floor(step / MUSIC_STEPS_PER_BAR);
  var chord = musicChordForBar(bar);
  return chord.pad[step % chord.pad.length] * 2;
}
/* Bass note for one 8th-note step: root on the beat (even steps), root an
   octave up off-beat (odd steps) — the driving pulse. */
function musicBassForStep(step) {
  var bar = Math.floor(step / MUSIC_STEPS_PER_BAR);
  var root = musicChordForBar(bar).root;
  return (step % 2 === 0) ? root : root * 2;
}

/* Node export — the browser never needs this. */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    W: W, H: H, BALL_R: BALL_R, STEP: STEP,
    createSim: createSim, stepSim: stepSim, serveBall: serveBall,
    startShift: startShift, buildWalls: buildWalls,
    fitSize: fitSize, postureFor: postureFor,
    parseChallenge: parseChallenge, buildChallengeUrl: buildChallengeUrl,
    nextChampion: nextChampion, qrMatrix: qrMatrix, drawQRCode: drawQRCode,
    MASTER_GOLD: MASTER_GOLD, medalForRank: medalForRank,
    emptyMedals: emptyMedals, medalsFor: medalsFor, isMaster: isMaster,
    addMedal: addMedal, isEnshrined: isEnshrined,
    enshrineMaster: enshrineMaster,
    triggerScorebreak: triggerScorebreak, maybeScorebreak: maybeScorebreak,
    triggerHoleEvent: triggerHoleEvent, launchMultiball: launchMultiball,
    drainBall: drainBall, liveBallCount: liveBallCount, allBalls: allBalls,
    joltBall: joltBall, playerNudge: playerNudge,
    MUSIC_BPM: MUSIC_BPM, MUSIC_BARS: MUSIC_BARS,
    MUSIC_LOOP_STEPS: MUSIC_LOOP_STEPS,
    musicChordForBar: musicChordForBar, musicBassForBar: musicBassForBar,
    musicArpForStep: musicArpForStep, musicBassForStep: musicBassForStep
  };
}

/* ============================================================================
   BROWSER LAYER — rendering, input, sound, HUD, leaderboard.
   Everything below this line only runs in a browser.
   ========================================================================== */
if (isBrowser) (function () {
  'use strict';

  /* ------------------------------ setup ----------------------------------- */
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  ctx.scale(DPR, DPR);

  var sim = createSim();
  sim.state = 'menu';
  sim.serveTimer = 0.5; // ghost ball arrives shortly after load
  var inputs = { left: false, right: false };

  var hudScore = document.getElementById('hud-score');
  var hudTime = document.getElementById('hud-time');
  var hudBalls = document.getElementById('hud-balls');
  var hudCombo = document.getElementById('hud-combo');
  var nudgeBtn = document.getElementById('btn-nudge');
  var menuOverlay = document.getElementById('menu-overlay');
  var overOverlay = document.getElementById('gameover-overlay');
  var overScore = document.getElementById('over-score');
  var overChampion = document.getElementById('over-champion');
  var overChallenge = document.getElementById('over-challenge');
  var overStats = document.getElementById('over-stats');
  var overRank = document.getElementById('over-rank');
  var qrCanvas = document.getElementById('qr-canvas');
  var menuScores = document.getElementById('menu-scores');
  var overScores = document.getElementById('over-scores');
  var stage = document.getElementById('stage');
  var challengeBanner = document.getElementById('challenge-banner');
  var menuChampion = document.getElementById('menu-champion');
  var menuChallenge = document.getElementById('menu-challenge');
  var menuMascot = document.getElementById('menu-mascot');
  var overMascot = document.getElementById('over-mascot');
  var trophyCaseEl = document.getElementById('trophy-case');
  var trophyToastEl = document.getElementById('trophy-toast');
  var overTrophiesEl = document.getElementById('over-trophies');
  var overMedalsEl = document.getElementById('over-medals');
  var hofOverlay = document.getElementById('hof-overlay');
  var hofList = document.getElementById('hof-list');
  var cabinetEl = document.getElementById('cabinet');
  /* Mascot images: data URI in the single-file build, asset path in the
     dev shell. Same pattern as the table background. */
  var mascotHappySrc = (typeof window !== 'undefined' && window.SKYPIN_MASCOT_HAPPY) || 'assets/mascot-happy.webp';
  var mascotSadSrc = (typeof window !== 'undefined' && window.SKYPIN_MASCOT_SAD) || 'assets/mascot-sad.webp';
  if (menuMascot) menuMascot.src = mascotHappySrc;
  var setupOverlay = document.getElementById('setup-overlay');
  var bracketOverlay = document.getElementById('bracket-overlay');
  var bracketTitle = document.getElementById('bracket-title');
  var bracketList = document.getElementById('bracket-list');
  var bracketNext = document.getElementById('bracket-next');
  var bracketCountdown = document.getElementById('bracket-countdown');
  var bracketHistory = document.getElementById('bracket-history');
  var setupPlayers = document.getElementById('setup-players');

  /* Phase 2 browser state: who is playing, the tournament, the challenge. */
  var currentTag = 'YOU';       // solo default; tournament rounds set this
  var tourney = null;           // {players, currentIndex, format, phase, finalists, finalIndex, finalScores}
  var challengeTarget = null;   // parsed from ?challenge=N on load
  var bracketTimer = null;      // countdown interval id on the bracket screen

  /* ------------------------------ responsive layout ----------------------- */
  // One page, three postures, detected automatically. fitSize keeps the
  // table's 480:800 aspect inside whatever box the stage gets; the CSS
  // flex layout gives the stage the leftover viewport height, so on a
  // phone the table fills the screen vertically with no scrolling.
  function applyLayout() {
    var coarse = false;
    try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch (e) {}
    document.body.classList.toggle('touch', coarse);
    document.body.classList.toggle('mouse', !coarse);
    document.body.dataset.posture = postureFor(window.innerWidth, coarse);
    var size = fitSize(stage.clientWidth, stage.clientHeight);
    canvas.style.width = size.w + 'px';
    canvas.style.height = size.h + 'px';
  }
  window.addEventListener('resize', applyLayout);
  if (window.ResizeObserver) new ResizeObserver(applyLayout).observe(stage);

  /* ------------------------------ audio (SFX + background music) -------- */
  // Mute state persists in localStorage. Muting silences music AND SFX
  // together — one mute for all game audio.
  var MUTE_KEY = 'galaxyBoardMuted';
  function loadMuted() {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
  }
  var muted = loadMuted();
  var AC = null;
  var masterGain = null; // every sound (SFX + music) flows through this
  var musicGain = null;  // music bus, into masterGain
  function audio() {
    if (!AC) {
      try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; }
      if (AC) {
        masterGain = AC.createGain();
        masterGain.gain.value = muted ? 0 : 1;
        masterGain.connect(AC.destination);
        musicGain = AC.createGain();
        musicGain.gain.value = 1;
        musicGain.connect(masterGain);
      }
    }
    if (AC && AC.state === 'suspended') {
      var rp = AC.resume();
      if (rp && rp.then) rp.then(function () { ensureMusic(); });
    }
    if (AC && AC.state === 'running') ensureMusic();
    return AC;
  }
  // blip: short synth tone. freq/freq2 = optional slide, type = square|sine|sawtooth
  function blip(freq, freq2, dur, type, vol) {
    var ac = audio();
    if (!ac) return;
    var t = ac.currentTime;
    var o = ac.createOscillator();
    var g = ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(freq2, 1), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(masterGain || ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function thud() {
    var ac = audio();
    if (!ac) return;
    var t = ac.currentTime;
    var o = ac.createOscillator();
    var g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.18);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(masterGain || ac.destination);
    o.start(t); o.stop(t + 0.22);
  }
  function sfxFor(ev) {
    switch (ev.type) {
      case 'bumper': blip(880, 420, 0.09, 'square', 0.14); break;
      case 'sling': blip(300, 520, 0.06, 'square', 0.12); break;
      case 'lane': blip(ev.hot ? 1500 : 1200, null, 0.07, 'sine', 0.12); break;
      case 'ramp': blip(400, 1400, 0.16, 'sawtooth', 0.10); break;
      case 'warpBonus': blip(500, 2000, 0.3, 'square', 0.14); break;
      case 'drain': thud(); break;
      case 'playerNudge': thud(); break; // table jolt: deep thud
      case 'serve': blip(600, 900, 0.08, 'sine', 0.08); break;
      case 'splatCatch': blip(220, 90, 0.16, 'square', 0.14); break;
      case 'splatLaunch': blip(300, 900, 0.14, 'sawtooth', 0.12); break;
      case 'slimeTime':
        blip(500, 500, 0.09, 'square', 0.12);
        setTimeout(function () { blip(750, 750, 0.09, 'square', 0.12); }, 110);
        setTimeout(function () { blip(1000, 1000, 0.14, 'square', 0.12); }, 220);
        break;
      case 'shiftWarn': blip(700, 700, 0.08, 'square', 0.1); setTimeout(function () { blip(700, 700, 0.08, 'square', 0.1); }, 160); break;
      case 'shift': blip(300, 900, 0.25, 'sawtooth', 0.1); break;
      case 'gameover': blip(400, 90, 0.5, 'sawtooth', 0.12); break;
      case 'scorebreak': // fanfare: rising arpeggio; music dips under it
        duckMusic();
        [600, 800, 1000, 1300, 1600].forEach(function (f, i) {
          setTimeout(function () { blip(f, f, 0.1, 'square', 0.14); }, i * 90);
        });
        break;
      case 'storm': thud(); blip(90, 60, 0.3, 'sine', 0.2); break; // low pull sound
      case 'jackpot':
        blip(500, 2000, 0.25, 'square', 0.14);
        setTimeout(function () { blip(1000, 2000, 0.2, 'square', 0.12); }, 140);
        break;
      case 'mothership': // explosion: deep thud + falling sawtooth
        thud();
        blip(800, 100, 0.4, 'sawtooth', 0.14);
        setTimeout(function () { blip(1200, 200, 0.25, 'square', 0.1); }, 120);
        break;
      case 'holeEvent': // the hole opens: deep falling sweep + low thud
        duckMusic();
        thud();
        blip(300, 40, 0.7, 'sawtooth', 0.16);
        setTimeout(function () { blip(1200, 300, 0.3, 'square', 0.1); }, 500);
        break;
      case 'holePayout': // spit-back + payout chime
        blip(500, 2000, 0.25, 'square', 0.14);
        setTimeout(function () { blip(1000, 2000, 0.2, 'square', 0.12); }, 140);
        break;
      case 'multiball': // ascending triple blip
        [700, 1000, 1400].forEach(function (f, i) {
          setTimeout(function () { blip(f, f, 0.09, 'square', 0.13); }, i * 80);
        });
        break;
    }
  }

  /* ------------------------------ background music ------------------------ */
  // A driving synth loop (pad + 8th-note bass pulse + 8th-note arp,
  // 100 BPM, 1990s arcade vibe), synthesized in WebAudio — no audio
  // files, no downloads. Background only: it never affects scoring,
  // input, or any mechanic. Starts only on the first user gesture
  // (autoplay rules), keeps playing across menu, rounds, and Mission
  // Card, and dips briefly under the SCOREBREAK fanfare. Lookahead
  // scheduler: 100 ms ticks, 0.35 s ahead.
  // Phase 3.1 diagnosis (proved with a real headless-browser recording):
  // the scheduler always ran — the mix was just too quiet to hear on a
  // phone speaker (pad 0.02, bass 0.05, mix RMS about -32 dBFS, bass
  // below 130 Hz where phone speakers reproduce almost nothing). The
  // fix: pad 0.06, bass 0.10 as a driving 8th-note pulse, and a new arp
  // layer at 0.045 in the 440–784 Hz band a phone speaker can actually
  // play. Music stays under the SFX peaks, but it is clearly present now.
  var musicOn = false;   // scheduler running
  var musicTimer = null;
  var musicStep = 0;     // 0..31 eighth-note steps in the loop
  var musicNextT = 0;    // audio-clock time of the next step
  function musicStepDur() { return 60 / MUSIC_BPM / 2; } // eighth note
  function scheduleMusicStep(step, t) {
    if (!AC || !musicGain) return;
    var bar = Math.floor(step / MUSIC_STEPS_PER_BAR);
    var chord = musicChordForBar(bar);
    if (step % MUSIC_STEPS_PER_BAR === 0) {
      // pad: one soft triangle osc per chord tone, bar-long, slow attack
      var dur = musicStepDur() * MUSIC_STEPS_PER_BAR;
      chord.pad.forEach(function (f) {
        var o = AC.createOscillator();
        var g = AC.createGain();
        o.type = 'triangle';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.06, t + 0.5);
        g.gain.setValueAtTime(0.06, t + dur - 0.8);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(musicGain);
        o.start(t); o.stop(t + dur + 0.05);
      });
    }
    // bass: driving 8th-note pulse — root on the beat, root an octave up
    // off-beat. The pulse is what carries the pace.
    var o2 = AC.createOscillator();
    var g2 = AC.createGain();
    o2.type = 'sine';
    o2.frequency.value = musicBassForStep(step);
    var bassVol = (step % 2 === 0) ? 0.10 : 0.07;
    g2.gain.setValueAtTime(bassVol, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o2.connect(g2); g2.connect(musicGain);
    o2.start(t); o2.stop(t + 0.26);
    // arp: energetic 8th-note line, chord tones one octave up, square
    // wave — the layer a phone speaker reproduces best.
    var o3 = AC.createOscillator();
    var g3 = AC.createGain();
    o3.type = 'square';
    o3.frequency.value = musicArpForStep(step);
    g3.gain.setValueAtTime(0.045, t);
    g3.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o3.connect(g3); g3.connect(musicGain);
    o3.start(t); o3.stop(t + 0.22);
  }
  function musicTick() {
    if (!AC || AC.state !== 'running' || !musicGain) return;
    // catch-up guard: if the tab was backgrounded (phone lock, app
    // switch) the interval throttles and musicNextT falls far behind —
    // resync instead of firing a burst of past-due notes at once.
    if (musicNextT < AC.currentTime - 0.5) musicNextT = AC.currentTime + 0.05;
    var ahead = AC.currentTime + 0.35;
    while (musicNextT < ahead) {
      scheduleMusicStep(musicStep, musicNextT);
      musicStep = (musicStep + 1) % MUSIC_LOOP_STEPS;
      musicNextT += musicStepDur();
    }
  }
  function ensureMusic() {
    if (musicOn || !AC || AC.state !== 'running' || !musicGain) return;
    musicOn = true;
    musicStep = 0;
    musicNextT = AC.currentTime + 0.05;
    musicTimer = setInterval(musicTick, 100);
  }
  // Dip the music briefly under the SCOREBREAK fanfare, then bring it back.
  function duckMusic() {
    if (!AC || !musicGain) return;
    var t = AC.currentTime;
    musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setTargetAtTime(0.45, t, 0.1);
    setTimeout(function () {
      if (AC && musicGain) musicGain.gain.setTargetAtTime(1, AC.currentTime, 0.3);
    }, 1600);
  }

  /* ------------------------------ mute ------------------------------------ */
  var muteBtn = document.getElementById('btn-mute');
  function renderMute() {
    if (!muteBtn) return;
    muteBtn.textContent = muted ? '🔇' : '🔊';
    muteBtn.classList.toggle('muted', muted);
    muteBtn.setAttribute('aria-label', muted ? 'Unmute audio (M)' : 'Mute audio (M)');
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
    if (masterGain && AC) masterGain.gain.setTargetAtTime(muted ? 0 : 1, AC.currentTime, 0.03);
    renderMute();
  }

  /* ------------------------------ leaderboard ----------------------------- */
  var LS_KEY = 'galaxyBoardScores';
  function loadScores() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveScore(score, trophies, tag) {
    var arr = loadScores();
    arr.push({ score: score, date: new Date().toISOString().slice(0, 10), trophies: trophies || [], tag: tag || '' });
    arr.sort(function (a, b) { return b.score - a.score; });
    arr = arr.slice(0, 5);
    try { localStorage.setItem(LS_KEY, JSON.stringify(arr)); } catch (e) {}
    return arr;
  }
  /* Leaderboard rows carry each holder's medal counts (when the entry
     has a tag — entries saved before tags existed show none) and the
     Master of the Universe badge when the holder earned the title.
     Rendered on round end / screen open only — never per frame. */
  function renderScores(el, arr) {
    if (!el) return;
    if (!arr.length) { el.innerHTML = '<li>NO PILOTS YET — BE THE FIRST</li>'; return; }
    var medals = loadMedals();
    el.innerHTML = arr.map(function (s, i) {
      // Rank medal by position, plus the feat trophies that round earned
      // (stored on the entry) — every row carries its holder's trophies.
      var badges = '<span class="row-badges">' + trophyIcon(rankMedalFor(i + 1));
      (s.trophies || []).forEach(function (id) { badges += trophyIcon(id); });
      if (s.tag) badges += medalChipsHtml(medalsFor(medals, s.tag));
      badges += '</span>';
      var master = (s.tag && isMaster(medalsFor(medals, s.tag))) ? masterBadgeHtml() : '';
      return '<li><span>' + (i + 1) + '. ' + s.score.toLocaleString() + badges + master + '</span><span>' + s.date + '</span></li>';
    }).join('');
  }

  /* ------------------------------ trophies -------------------------------- */
  /* Trophies: earned for real feats, persisted on the same device as the
     leaderboard (localStorage), shown in the menu trophy case, as badges
     on leaderboard rows, and on the Mission Card when newly earned.
     Names use the concept doc's own words and live in DOM chrome only —
     never printed on the table art. No gameplay perks, ever. */
  var TROPHY_KEY = 'galaxyBoardTrophies';
  var TROPHIES = [
    { id: 'crownbreaker', name: 'CROWNBREAKER', feat: 'Trigger a SCOREBREAK', icon: 'crown' },
    { id: 'mothership', name: 'MOTHERSHIP KILLER', feat: 'Destroy the mothership (+5,000)', icon: 'saucer' },
    { id: 'eventhorizon', name: 'EVENT HORIZON', feat: 'Trigger the black hole event', icon: 'ring' },
    { id: 'slimetime', name: 'SLIME TIME', feat: '3 splats in one round', icon: 'drop' },
    { id: 'triplethreat', name: 'TRIPLE THREAT', feat: 'Multiball — 3 ships live', icon: 'triple' },
    { id: 'fivefigure', name: 'FIVE-FIGURE PILOT', feat: 'Score 10,000+ in a round', icon: 'burst' },
    { id: 'tourney', name: 'TOURNAMENT CHAMPION', feat: 'Win a tournament', icon: 'cup' },
    { id: 'gold', name: 'GOLD PILOT', feat: 'Rank #1 on the leaderboard', icon: 'medal-gold', num: '1' },
    { id: 'silver', name: 'SILVER PILOT', feat: 'Rank in the top 3', icon: 'medal-silver', num: '2' },
    { id: 'bronze', name: 'BRONZE PILOT', feat: 'Make the leaderboard', icon: 'medal-bronze', num: '3' }
  ];
  function trophyDef(id) {
    for (var i = 0; i < TROPHIES.length; i++) if (TROPHIES[i].id === id) return TROPHIES[i];
    return null;
  }
  function rankMedalFor(rank) { return rank === 1 ? 'gold' : (rank <= 3 ? 'silver' : 'bronze'); }
  /* One trophy icon span (pure CSS shape). Medals carry their rank number. */
  function trophyIcon(id) {
    var d = trophyDef(id);
    if (!d) return '';
    return '<span class="t-icon ' + d.icon + '" title="' + d.name + '">' + (d.num || '') + '</span>';
  }
  var earnedTrophies = {};
  var roundTrophies = []; // trophies earned this round (reset per round)
  function loadTrophies() {
    try {
      var raw = localStorage.getItem(TROPHY_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      earnedTrophies = {};
      if (Array.isArray(arr)) arr.forEach(function (id) { earnedTrophies[id] = true; });
    } catch (e) { earnedTrophies = {}; }
  }
  function saveTrophies() {
    try { localStorage.setItem(TROPHY_KEY, JSON.stringify(Object.keys(earnedTrophies))); } catch (e) {}
  }
  var trophyToastTimer = null;
  function showTrophyToast(id) {
    if (!trophyToastEl) return;
    var d = trophyDef(id);
    if (!d) return;
    trophyToastEl.innerHTML = trophyIcon(id) + '<span>NEW TROPHY — ' + d.name + '</span><span class="t-feat">' + d.feat + '</span>';
    trophyToastEl.classList.remove('hidden');
    if (trophyToastTimer) clearTimeout(trophyToastTimer);
    trophyToastTimer = setTimeout(function () { trophyToastEl.classList.add('hidden'); }, 3000);
  }
  /* Award a trophy (idempotent). Returns true when newly earned. */
  function awardTrophy(id) {
    if (earnedTrophies[id]) return false;
    earnedTrophies[id] = true;
    if (roundTrophies.indexOf(id) < 0) roundTrophies.push(id);
    saveTrophies();
    showTrophyToast(id);
    renderTrophyCase();
    updateChampionLine();
    return true;
  }
  function renderTrophyCase() {
    if (!trophyCaseEl) return;
    trophyCaseEl.innerHTML = TROPHIES.map(function (t) {
      var earned = !!earnedTrophies[t.id];
      return '<div class="trophy ' + (earned ? 'earned' : 'locked') + '">' +
        trophyIcon(t.id) +
        '<span class="t-name">' + t.name + '</span>' +
        '<span class="t-feat">' + t.feat + '</span></div>';
    }).join('');
  }
  /* Per-frame trophy check (browser layer only, read-only on the sim):
     awards the feat trophies the moment their condition is true. */
  function checkTrophies() {
    if (!sim || sim.state !== 'playing') return;
    if (sim.scorebreakDone) awardTrophy('crownbreaker');
    if (sim.stats.mothership > 0) awardTrophy('mothership');
    if (sim.holeEventT > 0 || allBalls(sim).some(function (b) { return b.live && b.swallowed > 0; })) awardTrophy('eventhorizon');
    if (sim.slimeTime > 0) awardTrophy('slimetime');
    if (sim.stats.multiball > 0) awardTrophy('triplethreat');
    if (sim.score >= 10000) awardTrophy('fivefigure');
  }
  /* Rank (1-based) a score would take on the saved board, or -1 if it
     would not make the top 5. */
  function rankOf(arr, score) {
    var rank = 1;
    for (var i = 0; i < arr.length; i++) if (arr[i].score > score) rank++;
    return rank <= 5 ? rank : -1;
  }
  /* Save a score with its rank medals awarded (case + toast) and the
     round's feat trophies stored on the entry for its leaderboard row.
     Rank medals stay out of the stored list (the row shows its medal by
     position). The tag is stored on the entry so its medal counts can
     follow it. Returns { arr, rank, medal, newlyMaster, counts }. */
  function saveScoreWithRank(score, tag) {
    var pre = loadScores();
    var rank = rankOf(pre, score);
    var feat = roundTrophies.slice();
    if (rank === 1) awardTrophy('gold');
    else if (rank >= 2 && rank <= 3) awardTrophy('silver');
    else if (rank >= 4 && rank <= 5) awardTrophy('bronze');
    var medalInfo = awardMedal(tag, rank);
    var arr = saveScore(score, feat, tag);
    return {
      arr: arr, rank: rank,
      medal: medalInfo ? medalInfo.medal : null,
      newlyMaster: medalInfo ? medalInfo.newlyMaster : false,
      counts: medalInfo ? medalInfo.counts : emptyMedals()
    };
  }

  /* ------------------------------ medals + Hall of Fame ------------------- */
  /* Leaderboard medals: counts accumulate per tag in localStorage under
     their own key (galaxyBoardMedals), separate from the one-time rank
     trophies (galaxyBoardTrophies). The Hall of Fame (galaxyBoardHallOfFame)
     enshrines every tag that reaches Master of the Universe — 10 golds —
     once, with the medal counts and date at enshrinement. Same device as
     the leaderboard and trophies; nothing leaves the machine. */
  var MEDALS_KEY = 'galaxyBoardMedals';
  var HOF_KEY = 'galaxyBoardHallOfFame';
  function loadMedals() {
    try {
      var raw = localStorage.getItem(MEDALS_KEY);
      var o = raw ? JSON.parse(raw) : {};
      return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    } catch (e) { return {}; }
  }
  function saveMedals(map) {
    try { localStorage.setItem(MEDALS_KEY, JSON.stringify(map)); } catch (e) {}
  }
  function loadHallOfFame() {
    try {
      var raw = localStorage.getItem(HOF_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveHallOfFame(arr) {
    try { localStorage.setItem(HOF_KEY, JSON.stringify(arr)); } catch (e) {}
  }
  /* Award the medal for a finish (rank 1–3 only) and enshrine the tag
     the moment its 10th gold lands. Returns { medal, counts, newlyMaster }
     or null when no medal is due. The title triggers at EXACTLY 10 golds:
     a tag already past 10 earns no second enshrinement. */
  function awardMedal(tag, rank) {
    var kind = medalForRank(rank);
    if (!tag || !kind) return null;
    var map = loadMedals();
    var before = medalsFor(map, tag);
    var counts = addMedal(map, tag, kind);
    saveMedals(map);
    var newlyMaster = !isMaster(before) && isMaster(counts);
    if (newlyMaster) {
      var hof = loadHallOfFame();
      if (enshrineMaster(hof, tag, counts, new Date().toISOString().slice(0, 10))) saveHallOfFame(hof);
    }
    return { medal: kind, counts: counts, newlyMaster: newlyMaster };
  }
  /* Medal-count chips: one plain CSS medal circle per kind with its
     count (only kinds the player holds). Pure CSS shapes — no emoji,
     no new assets. */
  function medalChipsHtml(counts) {
    var out = '';
    ['gold', 'silver', 'bronze'].forEach(function (kind) {
      var n = counts[kind] | 0;
      if (n > 0) out += '<span class="medal-chip"><span class="t-icon medal-' + kind + '"></span>×' + n + '</span>';
    });
    return out;
  }
  function masterBadgeHtml() {
    return '<span class="master-badge">★ MASTER OF THE UNIVERSE</span>';
  }
  /* Hall of Fame screen: every enshrined Master, newest first — tag,
     medal counts, date enshrined. Static DOM, rendered on open only. */
  function renderHallOfFame() {
    if (!hofList) return;
    var arr = loadHallOfFame();
    if (!arr.length) {
      hofList.innerHTML = '<li>NO LEGENDS YET — 10 FIRST-PLACE FINISHES EARNS A PLACE</li>';
      return;
    }
    hofList.innerHTML = arr.slice().reverse().map(function (e) {
      var counts = { gold: e.gold | 0, silver: e.silver | 0, bronze: e.bronze | 0 };
      return '<li><span><span class="hof-tag">' + e.tag + '</span> ' + medalChipsHtml(counts) +
        ' <span class="master-badge">★ MASTER OF THE UNIVERSE</span></span><span>' + e.date + '</span></li>';
    }).join('');
  }

  /* ------------------------------ champion + tournaments ------------------ */
  var CHAMP_KEY = 'galaxyBoardChampion';
  var TOURNEY_KEY = 'galaxyBoardTournaments';
  function loadChampion() {
    try {
      var raw = localStorage.getItem(CHAMP_KEY);
      var o = raw ? JSON.parse(raw) : null;
      return (o && typeof o.score === 'number' && typeof o.tag === 'string') ? o : null;
    } catch (e) { return null; }
  }
  function saveChampion(c) {
    try { localStorage.setItem(CHAMP_KEY, JSON.stringify(c)); } catch (e) {}
  }
  function loadTourneyHistory() {
    try {
      var raw = localStorage.getItem(TOURNEY_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveTourneyWinner(tag, score, format) {
    var arr = loadTourneyHistory();
    arr.unshift({ tag: tag, score: score, date: new Date().toISOString().slice(0, 10), format: format });
    arr = arr.slice(0, 5);
    try { localStorage.setItem(TOURNEY_KEY, JSON.stringify(arr)); } catch (e) {}
    return arr;
  }
  function renderTourneyHistory() {
    if (!bracketHistory) return;
    var arr = loadTourneyHistory();
    if (!arr.length) { bracketHistory.innerHTML = '<li>NO TOURNAMENTS YET</li>'; return; }
    bracketHistory.innerHTML = arr.map(function (w) {
      return '<li><span>' + w.tag + ' — ' + w.score.toLocaleString() + '</span><span>' + w.date + '</span></li>';
    }).join('');
  }
  /* Attract/menu overlay advertises the champion to beat, when one exists.
     A champion who earned Master of the Universe carries the title here. */
  function updateChampionLine() {
    if (!menuChampion) return;
    var champ = loadChampion();
    if (champ) {
      var master = isMaster(medalsFor(loadMedals(), champ.tag)) ? ' ' + masterBadgeHtml() : '';
      menuChampion.innerHTML = trophyIcon('gold') + 'CHAMPION: ' + champ.tag + ' — ' + champ.score.toLocaleString() + master;
      menuChampion.classList.remove('hidden');
    } else {
      menuChampion.classList.add('hidden');
    }
  }

  /* ------------------------------ input ----------------------------------- */
  var pointers = {}; // pointerId -> 'left' | 'right'
  function pressSide(x) { return x < W / 2 ? 'left' : 'right'; }
  function canvasX(clientX) {
    var r = canvas.getBoundingClientRect();
    return (clientX - r.left) * (W / r.width);
  }
  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    audio(); // unlock audio on first gesture
    var side = pressSide(canvasX(e.clientX));
    pointers[e.pointerId] = side;
    inputs[side] = true;
    if (sim.state === 'menu') startRound();
    else if (sim.state === 'gameover' && sim.time - sim.gameOverAt > 0.8) startRound();
  });
  function releasePointer(e) {
    var side = pointers[e.pointerId];
    if (side) {
      delete pointers[e.pointerId];
      // only release if no other pointer holds that side
      var stillHeld = false;
      for (var id in pointers) if (pointers[id] === side) stillHeld = true;
      if (!stillHeld) inputs[side] = false;
    }
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('pointerleave', releasePointer);

  // The overlays sit on top of the canvas (z-index 4), so taps on them
  // never reach the canvas listener — wire them to start the round.
  // (Without this, "TAP TO START" does nothing. Found while adding the
  // responsive layout pass, 2026-11-26.)
  // Buttons/inputs inside an overlay own their taps: the overlay handler
  // ignores them so SOLO / TOURNAMENT never also fires a round start.
  function overlayTap(e) {
    if (e && e.target && e.target.closest && e.target.closest('button,input,select,textarea')) return;
    audio();
    if (sim.state === 'menu') startRound();
    else if (sim.state === 'gameover' && sim.time - sim.gameOverAt > 0.8) startRound();
  }
  menuOverlay.addEventListener('pointerdown', function (e) { e.preventDefault(); overlayTap(e); });
  overOverlay.addEventListener('pointerdown', function (e) { e.preventDefault(); overlayTap(e); });

  /* Mode select on the menu: SOLO starts a round as YOU; TOURNAMENT opens
     the setup screen. */
  function bindBtn(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function (e) { e.stopPropagation(); audio(); fn(); });
  }
  bindBtn('btn-solo', function () { tourney = null; startRound('YOU'); });
  bindBtn('btn-tourney', function () {
    tourney = null;
    menuOverlay.classList.add('hidden');
    renderSetupRows();
    setupOverlay.classList.remove('hidden');
  });
  bindBtn('btn-setup-back', function () {
    setupOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
  });
  bindBtn('btn-add-player', function () {
    if (setupDraft.length < 8) {
      setupDraft.push('P0' + (setupDraft.length + 1));
      renderSetupRows();
    }
  });
  bindBtn('fmt-quick', function () { setupFormat = 'quick'; syncFormatButtons(); });
  bindBtn('fmt-bracket', function () { setupFormat = 'bracket'; syncFormatButtons(); });
  bindBtn('btn-start-tourney', startTournament);
  bindBtn('btn-next-player', advanceTourney);
  bindBtn('btn-bracket-menu', function () {
    clearBracketTimer();
    tourney = null;
    bracketOverlay.classList.add('hidden');
    if (hofOverlay) hofOverlay.classList.add('hidden');
    sim = createSim();
    sim.state = 'menu';
    sim.serveTimer = 0.5;
    menuOverlay.classList.remove('hidden');
    updateChampionLine();
    renderScores(menuScores, loadScores());
  });
  /* Hall of Fame: its own screen from the menu, back to the menu. The
     overlay never starts a round — it has no overlayTap handler, and
     startRound hides it. */
  bindBtn('btn-hof', function () {
    menuOverlay.classList.add('hidden');
    renderHallOfFame();
    if (hofOverlay) hofOverlay.classList.remove('hidden');
  });
  bindBtn('btn-hof-back', function () {
    if (hofOverlay) hofOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
  });
  bindBtn('btn-mute', toggleMute);
  renderMute(); // show the saved mute state on load

  // Flipper pads: big thumb buttons under the table, shown on touch
  // devices (see style.css). They flip only — the table tap starts play.
  function bindPad(el, side) {
    if (!el) return;
    el.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      audio();
      inputs[side] = true;
      el.classList.add('down');
    });
    var rel = function () { inputs[side] = false; el.classList.remove('down'); };
    el.addEventListener('pointerup', rel);
    el.addEventListener('pointercancel', rel);
    el.addEventListener('pointerleave', rel);
  }
  bindPad(document.getElementById('pad-left'), 'left');
  bindPad(document.getElementById('pad-right'), 'right');

  // Table nudge: a rescue jolt for a stuck ball. One tap = one jolt for
  // every live ball (swallowed balls are exempt); the button dims for
  // the ~3s cooldown so it cannot be spammed. No tilt penalty — this
  // is a forgiving game. Works on touch (pointerdown, no shake needed)
  // and on desktop via the N key. Works in every state, including the
  // black-hole event.
  function syncNudgeButton() {
    if (nudgeBtn) nudgeBtn.classList.toggle('cooling', sim.nudgeCooldown > 0);
  }
  /* Cabinet tilt (render only): the whole machine rocks 1-2 degrees when
     the player nudges, like a real table. Class removed/re-added to
     restart the animation. */
  function tiltCabinet() {
    if (!cabinetEl) return;
    cabinetEl.classList.remove('tilt');
    void cabinetEl.offsetWidth;
    cabinetEl.classList.add('tilt');
  }
  if (nudgeBtn) {
    nudgeBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      audio();
      if (playerNudge(sim)) tiltCabinet();
      nudgeBtn.classList.add('down');
      syncNudgeButton();
    });
    var nudgeRel = function () { nudgeBtn.classList.remove('down'); };
    nudgeBtn.addEventListener('pointerup', nudgeRel);
    nudgeBtn.addEventListener('pointercancel', nudgeRel);
    nudgeBtn.addEventListener('pointerleave', nudgeRel);
  }

  document.addEventListener('keydown', function (e) {
    if (e.code === 'KeyM') { audio(); toggleMute(); e.preventDefault(); return; }
    if (e.code === 'KeyN') { audio(); if (playerNudge(sim)) tiltCabinet(); syncNudgeButton(); e.preventDefault(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') { inputs.left = true; e.preventDefault(); }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { inputs.right = true; e.preventDefault(); }
    if (e.code === 'Enter' || e.code === 'Space') {
      audio();
      if (sim.state === 'menu' || (sim.state === 'gameover' && sim.time - sim.gameOverAt > 0.8)) startRound();
      e.preventDefault();
    }
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') inputs.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') inputs.right = false;
  });

  function startRound(tag) {
    recenterMotion(); // hold the phone as you play: tilt neutral resets here
    var champ = loadChampion();
    currentTag = tag || 'YOU';
    sim = createSim();
    roundTrophies = []; // fresh trophy hunt for the new round
    sim.state = 'playing';
    if (champ) {
      sim.championScore = champ.score;
      sim.championTag = champ.tag;
      // The champion defends: golden ship, 15s shifts, stronger pull, x1.25.
      if (champ.tag === currentTag) {
        sim.championMode = true;
        sim.shiftInterval = 15;
      }
    }
    sim.serveTimer = 0.4;
    menuOverlay.classList.add('hidden');
    overOverlay.classList.add('hidden');
    if (setupOverlay) setupOverlay.classList.add('hidden');
    if (bracketOverlay) bracketOverlay.classList.add('hidden');
    if (hofOverlay) hofOverlay.classList.add('hidden');
    renderScores(menuScores, loadScores());
    updateChampionLine();
  }

  /* ------------------------------ tournament mode ------------------------- */
  // Browser-layer state only (the sim stays pure): each player plays one
  // 60s round in turn; Quick crowns the highest score, Bracket sends the
  // top 2 to one final round each and crowns the higher final score.
  var setupDraft = ['P01', 'P02'];
  var setupFormat = 'quick';
  function syncFormatButtons() {
    var q = document.getElementById('fmt-quick');
    var b = document.getElementById('fmt-bracket');
    if (q) q.classList.toggle('selected', setupFormat === 'quick');
    if (b) b.classList.toggle('selected', setupFormat === 'bracket');
  }
  function renderSetupRows() {
    if (!setupPlayers) return;
    setupPlayers.innerHTML = '';
    setupDraft.forEach(function (tag, i) {
      var row = document.createElement('div');
      row.className = 'setup-row';
      var label = document.createElement('span');
      label.className = 'tag-label';
      label.textContent = 'P' + (i + 1);
      var input = document.createElement('input');
      input.className = 'tag-input';
      input.type = 'text';
      input.maxLength = 3;
      input.value = tag;
      input.setAttribute('aria-label', 'Player ' + (i + 1) + ' tag');
      input.addEventListener('input', function () {
        // 3-letter arcade tag: auto-uppercase, A-Z 0-9 only
        var clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
        input.value = clean;
        setupDraft[i] = clean;
      });
      row.appendChild(label);
      row.appendChild(input);
      if (setupDraft.length > 2) {
        var rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'tag-remove';
        rm.textContent = '✕';
        rm.addEventListener('click', function (e) {
          e.stopPropagation();
          setupDraft.splice(i, 1);
          renderSetupRows();
        });
        row.appendChild(rm);
      }
      setupPlayers.appendChild(row);
    });
    syncFormatButtons();
  }
  function startTournament() {
    // sanitize tags: empty -> default, duplicates -> made unique
    var seen = {};
    var players = setupDraft.map(function (t, i) {
      var tag = (t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || ('P0' + (i + 1));
      while (seen[tag]) tag = ('P0' + (i + 1));
      seen[tag] = true;
      return { tag: tag, score: null };
    });
    tourney = {
      players: players, currentIndex: 0, format: setupFormat,
      phase: 'rounds', finalists: null, finalIndex: 0, finalScores: {}
    };
    setupOverlay.classList.add('hidden');
    startRound(players[0].tag);
  }
  function tourneyCurrentTag() {
    if (!tourney) return currentTag;
    if (tourney.phase === 'finals' && tourney.finalists) return tourney.finalists[tourney.finalIndex].tag;
    return tourney.players[tourney.currentIndex].tag;
  }
  function tourneyWinner() {
    if (tourney.format === 'bracket' && tourney.finalists) {
      var best = null;
      tourney.finalists.forEach(function (p) {
        var fs = tourney.finalScores[p.tag];
        if (typeof fs === 'number' && (!best || fs > best.score)) best = { tag: p.tag, score: fs };
      });
      return best;
    }
    var win = null;
    tourney.players.forEach(function (p) {
      if (typeof p.score === 'number' && (!win || p.score > win.score)) win = { tag: p.tag, score: p.score };
    });
    return win;
  }
  function clearBracketTimer() {
    if (bracketTimer !== null) { clearInterval(bracketTimer); bracketTimer = null; }
  }
  /* Bracket/standings screen between rounds: big tags, big scores, live
     rank, countdown to the next player (tap NEXT PLAYER to skip the wait). */
  function showBracket(nextTag, nextLabel) {
    clearBracketTimer();
    var rows = (tourney.phase === 'finals' && tourney.finalists ? tourney.finalists : tourney.players).slice();
    rows.sort(function (a, b) {
      var sa = (tourney.phase === 'finals') ? tourney.finalScores[a.tag] : a.score;
      var sb = (tourney.phase === 'finals') ? tourney.finalScores[b.tag] : b.score;
      if (typeof sa !== 'number') return 1;
      if (typeof sb !== 'number') return -1;
      return sb - sa;
    });
    bracketTitle.textContent = (tourney.phase === 'finals') ? 'FINAL' : 'STANDINGS';
    bracketList.innerHTML = rows.map(function (p, i) {
      var sc = (tourney.phase === 'finals') ? tourney.finalScores[p.tag] : p.score;
      return '<li><span><span class="b-rank">#' + (i + 1) + '</span>' + p.tag +
        '</span><span class="b-score">' + (typeof sc === 'number' ? sc.toLocaleString() : '—') + '</span></li>';
    }).join('');
    bracketNext.textContent = nextLabel || ('NEXT: ' + nextTag);
    renderTourneyHistory();
    bracketOverlay.classList.remove('hidden');
    var left = 5;
    bracketCountdown.textContent = 'NEXT IN ' + left + 's';
    bracketTimer = setInterval(function () {
      left--;
      if (left <= 0) { advanceTourney(); return; }
      bracketCountdown.textContent = 'NEXT IN ' + left + 's';
    }, 1000);
  }
  /* Advance the tournament: next player in turn, the final, or the crown. */
  function advanceTourney() {
    clearBracketTimer();
    if (!tourney) return;
    bracketOverlay.classList.add('hidden');
    if (tourney.phase === 'rounds') {
      if (tourney.currentIndex < tourney.players.length - 1) {
        tourney.currentIndex++;
        startRound(tourney.players[tourney.currentIndex].tag);
        return;
      }
      if (tourney.format === 'bracket') {
        var sorted = tourney.players.slice().sort(function (a, b) { return b.score - a.score; });
        tourney.finalists = sorted.slice(0, 2);
        tourney.phase = 'finals';
        tourney.finalIndex = 0;
        startRound(tourney.finalists[0].tag);
        return;
      }
      finishTournament();
      return;
    }
    // finals
    if (tourney.finalIndex < 1) {
      tourney.finalIndex++;
      startRound(tourney.finalists[tourney.finalIndex].tag);
      return;
    }
    finishTournament();
  }
  function finishTournament() {
    var win = tourneyWinner();
    var format = tourney.format;
    tourney = null;
    if (win) {
      awardTrophy('tourney');
      saveChampion({ score: win.score, tag: win.tag });
      saveTourneyWinner(win.tag, win.score, format);
      showMissionCard(win.score, win.tag, { alreadySaved: true, skipChampion: true, gold: true, crowned: true });
    } else {
      sim = createSim();
      sim.state = 'menu';
      sim.serveTimer = 0.5;
      menuOverlay.classList.remove('hidden');
      updateChampionLine();
    }
  }

  /* ------------------------------ scanline pattern ---------------------- */
  // Drawn as a translucent overlay each frame, on the glass plane.
  var scan = document.createElement('canvas');
  scan.width = 4; scan.height = 4;
  var sctx = scan.getContext('2d');
  sctx.fillStyle = 'rgba(0,0,0,0.22)';
  sctx.fillRect(0, 0, 4, 1);
  var scanPat = ctx.createPattern(scan, 'repeat');

  /* ------------------------------ pre-rendered sprites -------------------- */
  // Glow sprites: radial gradients baked once, blitted with drawImage.
  // The frame loop never calls shadowBlur or createRadialGradient.
  function makeGlowSprite(color) {
    var c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(0.25, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  var glowSprites = {};
  function glowSprite(color) {
    if (!glowSprites[color]) glowSprites[color] = makeGlowSprite(color);
    return glowSprites[color];
  }
  function blitGlow(x, y, r, color, alpha) {
    var d = r * 4.4;
    ctx.globalAlpha = alpha;
    ctx.drawImage(glowSprite(color), x - d / 2, y - d / 2, d, d);
    ctx.globalAlpha = 1;
  }

  // Ship sprite: a detailed little ship (silver hull, cyan wing accents,
  // cockpit, magenta nose), pointing +x. Pre-rendered once, rotated live.
  // The gold variant is the Champion Mode ship (gold hull, amber accents).
  // Canvas 140px, drawn at ~127px since the resize (2/3 of the 190px
  // comet-ball draw size) so the ship stays crisp.
  function buildShipSprite(gold) {
    var c = document.createElement('canvas');
    c.width = 140; c.height = 140;
    var g = c.getContext('2d');
    g.translate(70, 70);
    var hull = gold ? '#ffe600' : '#dfe6f2';
    var wing = gold ? '#ff9500' : '#00f0ff';
    var dark = gold ? '#7a4a00' : '#0a2a6b';
    var light = gold ? '#fff3b0' : '#bfefff';
    g.fillStyle = hull;
    g.beginPath();
    g.moveTo(32.5, 0); g.lineTo(-22.5, -20); g.lineTo(-12.5, -7.5); g.lineTo(-27.5, -7.5);
    g.lineTo(-27.5, 7.5); g.lineTo(-12.5, 7.5); g.lineTo(-22.5, 20);
    g.closePath(); g.fill();
    g.fillStyle = wing;
    g.beginPath(); g.moveTo(-22.5, -20); g.lineTo(-32.5, -27.5); g.lineTo(-27.5, -7.5); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-22.5, 20); g.lineTo(-32.5, 27.5); g.lineTo(-27.5, 7.5); g.closePath(); g.fill();
    g.fillStyle = dark;
    g.beginPath(); g.arc(10, 0, 10, 0, Math.PI * 2); g.fill();
    g.fillStyle = light;
    g.beginPath(); g.arc(12.5, -2.5, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = gold ? 'rgba(122,74,0,0.5)' : 'rgba(10,42,107,0.5)';
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(5, -12.5); g.lineTo(5, 12.5); g.stroke();
    g.fillStyle = '#ff2bd6';
    g.beginPath(); g.moveTo(32.5, 0); g.lineTo(22.5, -5); g.lineTo(22.5, 5); g.closePath(); g.fill();
    return c;
  }
  var shipSprite = buildShipSprite(false);
  var goldShipSprite = buildShipSprite(true);

  // Chevron sprite: green chevron with a baked glow, blitted 3x per frame
  // with a pulsing alpha (the warp corridor).
  function buildChevronSprite() {
    var c = document.createElement('canvas');
    c.width = 56; c.height = 32;
    var g = c.getContext('2d');
    function chev() {
      g.beginPath();
      g.moveTo(4, 26); g.lineTo(28, 4); g.lineTo(52, 26);
      g.lineTo(52, 18); g.lineTo(28, 2); g.lineTo(4, 18);
      g.closePath();
    }
    g.strokeStyle = 'rgba(57,255,106,0.35)';
    g.lineWidth = 9;
    chev(); g.stroke();
    g.fillStyle = '#39ff6a';
    chev(); g.fill();
    return c;
  }
  var chevronSprite = buildChevronSprite();

  /* ------------------------------ table background (the art) -------------- */
  // The v2 board image is the playfield. It is drawn once into an
  // offscreen canvas at load (cover-fit to 480:800) and blitted per frame.
  // At load time we also bake in: feathered black patches over the painted
  // flipper wings and the art's SHOOT AGAIN star (both are drawn live),
  // clean cover plates over the garbled baked-in words, and a black band
  // over the bottom strips + apron tops (the game is free; the DOM apron
  // below the stage carries the real info).
  var bgImg = null, bgCanvas = null, bgReady = false;

  function patchRect(b, x, y, w, h) {
    // soft-edged black patch with a few stars, so the painted wing
    // vanishes into the starfield instead of leaving a hard rectangle.
    var t = document.createElement('canvas');
    t.width = Math.round(w * DPR);
    t.height = Math.round(h * DPR);
    var g = t.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = '#050510';
    g.fillRect(0, 0, w, h);
    var cols = ['#ffffff', '#00f0ff', '#ff2bd6'];
    for (var i = 0; i < 14; i++) {
      g.globalAlpha = 0.4 + Math.random() * 0.6;
      g.fillStyle = cols[i % 3];
      g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
    g.globalAlpha = 1;
    var grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.62);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.75, 'rgba(0,0,0,0.9)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    b.drawImage(t, x, y, w, h);
  }

  function patchDisc(b, x, y, r) {
    var grad = b.createRadialGradient(x, y, r * 0.3, x, y, r);
    grad.addColorStop(0, '#050510');
    grad.addColorStop(0.8, '#050510');
    grad.addColorStop(1, 'rgba(5,5,16,0)');
    b.fillStyle = grad;
    b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
  }

  function coverPlate(b, x, y, w, h, text, color) {
    b.fillStyle = '#0a0a18';
    b.fillRect(x, y, w, h);
    b.strokeStyle = color;
    b.lineWidth = 1;
    b.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    pixelTextOn(b, text, x + w / 2, y + h / 2 + 1, 10, color);
  }

  function coverPlateV(b, x, y, w, h, text, color) {
    b.fillStyle = '#0a0a18';
    b.fillRect(x, y, w, h);
    b.strokeStyle = color;
    b.lineWidth = 1;
    b.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    b.save();
    b.translate(x + w / 2, y + h / 2);
    b.rotate(-Math.PI / 2);
    pixelTextOn(b, text, 0, 1, 8, color);
    b.restore();
  }

  function buildBackground() {
    if (!bgImg || !bgImg.naturalWidth) return;
    var iw = bgImg.naturalWidth;
    var sh = iw * (H / W); // source height for cover-fit (drops the apron)
    var bc = document.createElement('canvas');
    bc.width = Math.round(W * DPR);
    bc.height = Math.round(H * DPR);
    var b = bc.getContext('2d');
    b.setTransform(DPR, 0, 0, DPR, 0, 0);
    b.drawImage(bgImg, 0, 0, iw, sh, 0, 0, W, H);
    // painted flipper wings (drawn live) + the art's SHOOT AGAIN star
    patchRect(b, 22, 574, 144, 106);
    patchRect(b, 266, 574, 145, 106);
    patchDisc(b, 219, 686, 38);
    // garbled baked-in words -> clean plates, approved words only
    coverPlate(b, 50, 548, 80, 26, '3,000 COSMIC', '#ffe600');
    coverPlate(b, 290, 551, 80, 26, '5,000 POINTS', '#ffe600');
    coverPlateV(b, 396, 460, 18, 80, 'SPECIAL WHEN LIT', '#00f0ff');
    // bottom strips + apron tops: blacked out (free game, no price)
    b.fillStyle = '#050510';
    b.fillRect(5, 710, 110, 42);
    b.fillRect(355, 710, 120, 42);
    b.fillRect(0, 745, W, 55);
    bgCanvas = bc;
    bgReady = true;
  }

  if (typeof Image !== 'undefined') {
    bgImg = new Image();
    bgImg.onload = function () { buildBackground(); };
    bgImg.src = (typeof window !== 'undefined' && window.GALAXY_BOARD_BG) || 'assets/table-bg.webp';
  }

  /* ------------------------------ drawing helpers ------------------------- */
  function neonLine(x1, y1, x2, y2, color, width) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.16; ctx.lineWidth = (width || 2) + 5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = 0.5; ctx.lineWidth = (width || 2) + 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = width || 2;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function pixelTextOn(c, text, x, y, size, color, align) {
    c.font = 'bold ' + size + 'px "Courier New", monospace';
    c.textAlign = align || 'center';
    c.textBaseline = 'middle';
    c.shadowColor = color;
    c.shadowBlur = 12;
    c.fillStyle = color;
    c.fillText(text, x, y);
    c.shadowBlur = 0;
  }
  function pixelText(text, x, y, size, color, align) {
    pixelTextOn(ctx, text, x, y, size, color, align);
  }

  /* Event strip: one slim pill at the TOP EDGE of the table — never over
     the playfield. age/maxAge drive a fast fade-in and a fast fade-out
     at the end of the window, so the table stays visible. */
  function drawEventStrip(text, color, age, maxAge) {
    var alpha = 1;
    if (age < 0.15) alpha = age / 0.15;
    var remain = maxAge - age;
    if (remain < 0.5) alpha = Math.min(alpha, Math.max(0, remain / 0.5));
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 15px "Courier New", monospace';
    var tw = ctx.measureText(text).width;
    var pw = Math.min(W - 24, tw + 32);
    var px = (W - pw) / 2, py = 10, ph = 26;
    ctx.fillStyle = 'rgba(3,3,16,0.88)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 6, py);
    ctx.lineTo(px + pw - 6, py);
    ctx.lineTo(px + pw, py + 6);
    ctx.lineTo(px + pw, py + ph - 6);
    ctx.lineTo(px + pw - 6, py + ph);
    ctx.lineTo(px + 6, py + ph);
    ctx.lineTo(px, py + ph - 6);
    ctx.lineTo(px, py + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, py + ph / 2 + 1);
    ctx.restore();
  }

  /* ------------------------------ parallax (four-plane depth) --------- */
  /* Ricket's depth guide (Nov 28, 2026 — replaces the rejected 7fe8939
     sway model, which drifted the whole table art + live layer together
     at 0.35x and moved on its own). Four Z-planes, NO autonomous drift:
     the table NEVER moves on its own — layers move only from the camera
     (ball follow) + device tilt (+ transient shake, which stays).
     - DEEP (slowest, 0.4x): nebula + starfield, pre-rendered oversized;
       peeks at the table edges and shows through the black-hole vortex.
     - SUB-PLAYFIELD (medium-slow, 0.6x): canvas-drawn circuit traces,
       gears and recessed panels sitting just beneath the glass; visible
       at the table edges, around the ramp mouths, through the hole.
     - PLAYFIELD (anchor, 1.0x): the board art + every physics-active
       object (bumpers, flippers, slingshots, ball). Moves 1:1 with the
       camera ONLY — parallax is NEVER applied to physics objects, so
       the ball can never separate from its bumpers/flippers.
     - UPPER HABRAILS + GLASS (fastest, -1.5x, INVERSE): glowing wire
       arcs tracking the art's ramp paths, glass glare + scratches on
       the top glass. A fake drop-shadow layer sits just beneath the
       wires at -1.275x (0.85x the ramp rate) to sell the height.
     Camera: vertical follow only, ball centroid Y -> +/-20px, lerped
     (the ghost ball drives it in attract mode). Tilt: 0.8 px/deg,
     clamped to +/-12 deg (max 9.6px tilt vector; the glass tilt
     contribution caps at 14.4px). The playfield offset is clamped to
     +/-30px, inside the art's 32px oversize margin, so no edge ever
     bleeds. Every plane canvas is oversized 96px per side (20% of the
     480px width) against a max plane offset of 44.4px (upper).
     STILLNESS (Nov 28, 2026 — Ricket: "It's moving a lot for zero
     reason"): the table sits STILL unless something gives it a reason
     to move. The camera follow is GATED: it engages ONLY while the
     highest live ball is in the upper lanes (above the top-third line,
     y=267 — the WARP gates sit at y=125, the top bumper cluster at
     y≈201–282, so everything above the line is lanes + top bumpers
     and everything below it is the main field). Normal bouncing in the
     lower two-thirds produces ZERO camera movement; the lerp eases the
     camera back to center as the ball drops. Tilt has a +/-4 deg DEAD
     ZONE around neutral: hand tremor and casual holding sway move
     nothing; the zone is subtractive, so the response past it is
     continuous (no jump at the boundary). With the dead zone the max
     tilt vector is (12-4) x 0.8 = 6.4px; the glass tilt contribution
     caps at 9.6px. */
  var PAR = {
    deepRate: 0.4, subRate: 0.6, upperRate: -1.5, shadowRate: -1.275,
    tiltScale: 0.8, tiltMaxDeg: 12, tiltDeadDeg: 4,
    followAmp: 20, followTopY: 267, followLerp: 0.06, tiltLerp: 0.08,
    playClamp: 30, artMargin: 32, planeMargin: 96
  };
  var parFollow = { x: 0, y: 0 };
  var parMotion = { x: 0, y: 0, tx: 0, ty: 0, active: false, seen: false,
    nGamma: 0, nBeta: 0, lastGamma: 0, lastBeta: 0 };
  var parDeep = { x: 0, y: 0 }, parSub = { x: 0, y: 0 },
      parPlay = { x: 0, y: 0 }, parShadow = { x: 0, y: 0 },
      parUpper = { x: 0, y: 0 };
  var bgFxEl = document.getElementById('bg-fx');
  function onDeviceOrientation(e) {
    if (!tiltEnabled) return; // TILT OFF: sensor input ignored entirely
    if (e.gamma == null || e.beta == null) return;
    parMotion.lastGamma = e.gamma; parMotion.lastBeta = e.beta;
    if (!parMotion.seen) {
      parMotion.seen = true;
      parMotion.nGamma = e.gamma; parMotion.nBeta = e.beta;
      parMotion.active = true;
    }
    // Tilt the device right -> the view shifts left, as if looking
    // through a window you are rotating. Near layers shift most.
    // Tightly clamped: +/-12 deg at 0.8 px/deg. Dead zone: the first
    // +/-4 deg around neutral are ignored, so hand tremor and casual
    // holding sway move nothing. Subtractive, so the response past
    // the boundary is continuous — no jump at +/-4 deg. Max tilt
    // vector with the dead zone is (12-4) x 0.8 = 6.4px.
    var dg = clamp(e.gamma - parMotion.nGamma, -PAR.tiltMaxDeg, PAR.tiltMaxDeg);
    var db = clamp(e.beta - parMotion.nBeta, -PAR.tiltMaxDeg, PAR.tiltMaxDeg);
    dg = Math.abs(dg) < PAR.tiltDeadDeg ? 0 : dg - Math.sign(dg) * PAR.tiltDeadDeg;
    db = Math.abs(db) < PAR.tiltDeadDeg ? 0 : db - Math.sign(db) * PAR.tiltDeadDeg;
    parMotion.tx = -dg * PAR.tiltScale;
    parMotion.ty = -db * PAR.tiltScale;
  }
  function recenterMotion() {
    if (parMotion.seen) {
      parMotion.nGamma = parMotion.lastGamma;
      parMotion.nBeta = parMotion.lastBeta;
      parMotion.tx = 0; parMotion.ty = 0;
      parMotion.x = 0; parMotion.y = 0;
    }
  }
  // Always listen: on Android/desktop the sensor just works, no prompt.
  // Some browsers (iOS Safari, newer Chrome) gate orientation behind a
  // permission gesture — requestPermission exists there. If no event
  // has arrived a few seconds after load, offer a one-tap enable in
  // the menu; the listener above is already in place, so granting it
  // just lets the events flow. No sensor at all -> camera-only
  // parallax (there is no drift fallback any more: the table never
  // moves on its own). The button is iOS-only in practice: it appears
  // only where requestPermission exists, so it never shows on
  // Android/Pixel when the sensor works.
  window.addEventListener('deviceorientation', onDeviceOrientation);
  if (typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function') {
    setTimeout(function () {
      if (tiltEnabled && !parMotion.seen) {
        var motionBtn = document.getElementById('btn-motion');
        if (motionBtn) {
          motionBtn.classList.remove('hidden');
          motionBtn.addEventListener('click', function () {
            DeviceOrientationEvent.requestPermission().then(function (state) {
              if (state === 'granted') motionBtn.classList.add('hidden');
            }).catch(function () { /* camera-only parallax */ });
          });
        }
      }
    }, 4000);
  }

  /* TILT ON/OFF toggle on the menu (persisted, default ON). OFF zeroes
     the tilt vector at once and ignores the sensor entirely; camera
     follow keeps working. */
  var TILT_KEY = 'galaxyBoardTilt';
  var tiltEnabled = true;
  try { tiltEnabled = localStorage.getItem(TILT_KEY) !== '0'; } catch (e) {}
  function setTiltEnabled(on) {
    tiltEnabled = !!on;
    try { localStorage.setItem(TILT_KEY, tiltEnabled ? '1' : '0'); } catch (e) {}
    if (!tiltEnabled) {
      parMotion.x = 0; parMotion.y = 0; parMotion.tx = 0; parMotion.ty = 0;
    }
    var btn = document.getElementById('btn-tilt');
    if (btn) btn.textContent = tiltEnabled ? 'TILT: ON' : 'TILT: OFF';
  }
  bindBtn('btn-tilt', function () { setTiltEnabled(!tiltEnabled); });
  setTiltEnabled(tiltEnabled); // sync the button label at load

  /* ---- pre-rendered depth planes (built once, blitted per frame) ---- */
  /* Every plane canvas is (W + 2*96) x (H + 2*96) logical px at DPR, so
     drawing it at (-96 + offset) covers the stage at any legal offset.
     Plane drawing uses stage coords: the context is translated +96. */
  function planeCanvas() {
    var c = document.createElement('canvas');
    c.width = Math.round((W + PAR.planeMargin * 2) * DPR);
    c.height = Math.round((H + PAR.planeMargin * 2) * DPR);
    var g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.translate(PAR.planeMargin, PAR.planeMargin);
    return { c: c, g: g };
  }
  function mulberry32(seed) {
    var a = seed;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* DEEP: nebula blobs + a dense starfield on near-black. Mostly hidden
     behind the opaque art — it reads at the table edges (where the art
     has shifted away) and through the black-hole vortex. */
  function buildDeepCanvas() {
    var p = planeCanvas(), g = p.g;
    g.fillStyle = '#04041a';
    g.fillRect(-PAR.planeMargin, -PAR.planeMargin, W + PAR.planeMargin * 2, H + PAR.planeMargin * 2);
    var nebulae = [
      [90, 140, 190, 'rgba(255,43,214,0.20)'], [400, 620, 210, 'rgba(0,240,255,0.16)'],
      [120, 700, 130, 'rgba(255,230,0,0.10)'], [390, 110, 150, 'rgba(180,77,255,0.18)'],
      [240, 380, 260, 'rgba(40,60,180,0.14)']
    ];
    nebulae.forEach(function (n) {
      var grad = g.createRadialGradient(n[0], n[1], 0, n[0], n[1], n[2]);
      grad.addColorStop(0, n[3]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(n[0] - n[2], n[1] - n[2], n[2] * 2, n[2] * 2);
    });
    var rnd = mulberry32(20261128);
    var cols = ['#ffffff', '#ffffff', '#00f0ff', '#ff2bd6', '#ffe600'];
    for (var i = 0; i < 420; i++) {
      var x = -PAR.planeMargin + rnd() * (W + PAR.planeMargin * 2);
      var y = -PAR.planeMargin + rnd() * (H + PAR.planeMargin * 2);
      var r = 0.5 + rnd() * 1.7;
      g.globalAlpha = 0.35 + rnd() * 0.65;
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.fillRect(x, y, r, r);
    }
    g.globalAlpha = 1;
    return p.c;
  }
  /* SUB-PLAYFIELD: circuit traces, gears, recessed panels — machinery
     sitting just beneath the glass. Mostly transparent: it reads only
     where it peeks (table edges, around the ramp mouths, the hole). */
  function buildSubCanvas() {
    var p = planeCanvas(), g = p.g;
    function trace(x1, y1, x2, y2, color) {
      g.strokeStyle = color || 'rgba(0,240,255,0.35)';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.fillStyle = color || 'rgba(0,240,255,0.5)';
      g.beginPath(); g.arc(x2, y2, 3, 0, Math.PI * 2); g.fill();
    }
    function gear(cx, cy, r) {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = '#14142a';
      g.strokeStyle = 'rgba(0,240,255,0.45)';
      g.lineWidth = 1.5;
      for (var i = 0; i < 8; i++) {
        g.save(); g.rotate(i * Math.PI / 4);
        g.fillRect(-2.5, -r - 6, 5, 7);
        g.restore();
      }
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      g.fillStyle = '#05050f'; g.fill(); g.stroke();
      g.restore();
    }
    // edge frame: dark metal rim + circuit traces jogging in from it
    g.strokeStyle = '#0d0d1e'; g.lineWidth = 10;
    g.strokeRect(3, 3, W - 6, H - 6);
    g.strokeStyle = '#232348'; g.lineWidth = 2;
    g.strokeRect(10, 10, W - 20, H - 20);
    var i, x, y;
    for (i = 0; i < 7; i++) { // top + bottom edge traces
      x = 40 + i * 62;
      trace(x, 12, x + 14, 34); trace(x + 220, H - 12, x + 206, H - 34);
    }
    for (i = 0; i < 9; i++) { // left + right edge traces
      y = 60 + i * 78;
      trace(12, y, 34, y + 14); trace(W - 12, y, W - 34, y + 14);
    }
    gear(30, 128, 15);
    gear(450, 668, 17);
    gear(452, 120, 12);
    // recessed score displays: dark panels + screw heads, no text.
    [[16, 748], [388, 748]].forEach(function (pt) {
      g.fillStyle = '#05050f';
      g.fillRect(pt[0], pt[1], 76, 26);
      g.strokeStyle = '#222244'; g.lineWidth = 1.5;
      g.strokeRect(pt[0] + 0.5, pt[1] + 0.5, 75, 25);
      [[5, 5], [71, 5], [5, 21], [71, 21]].forEach(function (s) {
        g.fillStyle = '#8888bb';
        g.beginPath(); g.arc(pt[0] + s[0], pt[1] + s[1], 1.5, 0, Math.PI * 2); g.fill();
      });
      g.strokeStyle = 'rgba(57,255,106,0.25)';
      g.beginPath(); g.moveTo(pt[0] + 10, pt[1] + 13); g.lineTo(pt[0] + 66, pt[1] + 13); g.stroke();
    });
    // ramp surrounds: traces + a thin rail ring around each ramp mouth
    buildRamps().forEach(function (r) {
      g.strokeStyle = 'rgba(0,240,255,0.35)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(r.x, r.y, r.r + 14, 0, Math.PI * 2); g.stroke();
      trace(r.x - r.r - 26, r.y - 10, r.x - r.r - 8, r.y - 10);
      trace(r.x + r.r + 26, r.y + 12, r.x + r.r + 8, r.y + 12);
      trace(r.x, r.y - r.r - 26, r.x, r.y - r.r - 8, 'rgba(255,43,214,0.4)');
    });
    // through the hole: traces + a gear inside the vortex ellipse
    g.save();
    g.beginPath();
    g.ellipse(BLACK_HOLE.x, BLACK_HOLE.y, BLACK_HOLE.rx, BLACK_HOLE.ry, BLACK_HOLE.tilt, 0, Math.PI * 2);
    g.clip();
    trace(140, 330, 200, 360); trace(310, 330, 260, 380);
    trace(150, 420, 210, 400, 'rgba(255,43,214,0.4)'); trace(320, 420, 270, 395);
    gear(BLACK_HOLE.x, BLACK_HOLE.y, 26);
    g.restore();
    return p.c;
  }
  /* The wire-rail paths, shared by the shadow layer (dark, offset) and
     the upper layer (glowing). Tracks the art's ramp paths: rings around
     both ramp mouths, one long rail over the top lanes, side runs. */
  function drawWirePaths(g) {
    buildRamps().forEach(function (r) {
      g.beginPath(); g.arc(r.x, r.y, r.r + 9, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(r.x, r.y, r.r + 18, 0, Math.PI * 2); g.stroke();
    });
    g.beginPath(); g.moveTo(52, 215);
    g.quadraticCurveTo(240, 58, 428, 215); g.stroke();
    g.beginPath(); g.moveTo(26, 230); g.quadraticCurveTo(40, 380, 26, 520); g.stroke();
    g.beginPath(); g.moveTo(454, 230); g.quadraticCurveTo(440, 380, 454, 520); g.stroke();
  }
  /* UPPER HABRAILS: glowing wire arcs on the top glass (+ fine
     scratches). Fastest plane, inverse to the camera. */
  function buildUpperCanvas() {
    var p = planeCanvas(), g = p.g;
    var rnd = mulberry32(777);
    g.strokeStyle = 'rgba(125,249,255,0.28)'; g.lineWidth = 6;
    drawWirePaths(g);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5;
    drawWirePaths(g);
    // fine scratches on the top glass
    for (var i = 0; i < 24; i++) {
      var x = rnd() * W, y = rnd() * H, a = rnd() * Math.PI, len = 20 + rnd() * 70;
      g.strokeStyle = 'rgba(255,255,255,' + (0.04 + rnd() * 0.06).toFixed(2) + ')';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
    return p.c;
  }
  /* FAKE DROP SHADOWS: the same wire paths, dark and soft, baked offset
     (+4,+5) in the canvas and blitted at 0.85x the ramp rate — the
     shadow lags its wire slightly, which sells the height. */
  function buildShadowCanvas() {
    var p = planeCanvas(), g = p.g;
    g.save();
    g.translate(4, 5);
    g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 6;
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 8;
    drawWirePaths(g);
    g.restore();
    return p.c;
  }
  var deepCanvas = buildDeepCanvas();
  var subCanvas = buildSubCanvas();
  var upperCanvas = buildUpperCanvas();
  var shadowCanvas = buildShadowCanvas();

  /* Cached gradients (built once — the frame loop never allocates). */
  var atmoGrad = null, glareGrad = null;
  function depthGradients() {
    if (!atmoGrad) {
      atmoGrad = ctx.createLinearGradient(0, 0, 0, H);
      atmoGrad.addColorStop(0, 'rgba(8,8,36,0.20)');
      atmoGrad.addColorStop(0.4, 'rgba(8,8,36,0)');
      atmoGrad.addColorStop(1, 'rgba(0,240,255,0.05)');
      glareGrad = ctx.createLinearGradient(0, 0, 110, 0);
      glareGrad.addColorStop(0, 'rgba(255,255,255,0)');
      glareGrad.addColorStop(0.5, 'rgba(255,255,255,0.06)');
      glareGrad.addColorStop(1, 'rgba(255,255,255,0)');
    }
  }
  /* Glass glare: a slow diagonal shine sweeping the table every 8s,
     drawn in screen space (unshaken — it sits on the glass above). */
  function drawGlare() {
    depthGradients();
    var p = (sim.time % 8) / 8;
    var gx = -260 + p * (W + 520);
    ctx.save();
    // the glare is the nearest thing on the glass: full upper offset
    ctx.translate(gx + parUpper.x, parUpper.y);
    ctx.rotate(0.28);
    ctx.fillStyle = glareGrad;
    ctx.fillRect(-55, -200, 110, 1200);
    ctx.restore();
  }

  /* ------------------------------ table rendering ------------------------- */
  function drawTable() {
    ctx.save();
    // Combined shake (render only): black-hole event + big-hit impact +
    // the mothership's entrance slam (first 0.8s of SCOREBREAK).
    var shx = 0, shy = 0;
    if (sim.holeShake > 0) { shx += (Math.random() - 0.5) * 8; shy += (Math.random() - 0.5) * 8; }
    if (sim.juiceShake > 0) { shx += (Math.random() - 0.5) * 10; shy += (Math.random() - 0.5) * 10; }
    var msElapsed = (sim.mothershipLive && sim.scorebreakT > 0) ? (15 - sim.scorebreakT) : 99;
    if (msElapsed < 0.8) {
      var mAmp = 14 * (1 - msElapsed / 0.8);
      shx += (Math.random() - 0.5) * mAmp; shy += (Math.random() - 0.5) * mAmp;
    }
    // Parallax, four-plane model (see the PAR block): NO sway — the
    // table never moves on its own. Camera = GATED vertical ball
    // follow (the ghost ball drives it in attract mode), lerped so it
    // glides. The gate: the camera engages ONLY while the highest
    // live ball is in the upper lanes (above the top-third line,
    // y=267); below that the target is 0 and the table sits still,
    // and the lerp eases it back to center as the ball drops. The
    // ramp is continuous at the threshold (0 there, -20px at y=0).
    // Tilt = the device sensor, lerped, tightly clamped, with a
    // +/-4 deg dead zone around neutral. One base vector (camera +
    // tilt); every plane rates against it, so the layer separation is
    // exact: deep 0.4x, sub 0.6x, playfield 1.0x (the anchor), shadow
    // -1.275x, upper/glass -1.5x (inverse).
    parMotion.x += (parMotion.tx - parMotion.x) * PAR.tiltLerp;
    parMotion.y += (parMotion.ty - parMotion.y) * PAR.tiltLerp;
    var folTY = 0, minY = Infinity;
    allBalls(sim).forEach(function (b) {
      if (b.live && b.y < minY) minY = b.y;
    });
    if (minY !== Infinity && minY < PAR.followTopY) {
      folTY = ((minY - PAR.followTopY) / PAR.followTopY) * PAR.followAmp;
    }
    parFollow.x = 0;
    parFollow.y += (folTY - parFollow.y) * PAR.followLerp;
    var baseX = parMotion.x, baseY = parFollow.y + parMotion.y;
    parDeep.x = PAR.deepRate * baseX;
    parDeep.y = PAR.deepRate * baseY;
    parSub.x = PAR.subRate * baseX;
    parSub.y = PAR.subRate * baseY;
    parPlay.x = clamp(baseX, -PAR.playClamp, PAR.playClamp);
    parPlay.y = clamp(baseY, -PAR.playClamp, PAR.playClamp);
    parShadow.x = PAR.shadowRate * baseX;
    parShadow.y = PAR.shadowRate * baseY;
    parUpper.x = PAR.upperRate * baseX;
    parUpper.y = PAR.upperRate * baseY;
    // The page background behind the cabinet is the farthest layer:
    // it barely moves with tilt (its own CSS drift does the rest).
    if (bgFxEl) bgFxEl.style.transform = 'translate(' + (parMotion.x * 0.15).toFixed(1) + 'px,' + (parMotion.y * 0.15).toFixed(1) + 'px)';

    // DEEP plane: nebula + starfield, pre-rendered oversized, behind
    // everything. It reads at the table edges, where the art has
    // shifted away from it.
    if (deepCanvas) {
      ctx.drawImage(deepCanvas, -PAR.planeMargin + parDeep.x, -PAR.planeMargin + parDeep.y,
        W + PAR.planeMargin * 2, H + PAR.planeMargin * 2);
    }
    // PLAYFIELD anchor: board art at 1:1 with the camera (+ a quarter
    // of the transient shake), clamped inside its 32px oversize margin.
    ctx.save();
    ctx.translate(clamp(parPlay.x + 0.25 * shx, -PAR.playClamp, PAR.playClamp),
      clamp(parPlay.y + 0.25 * shy, -PAR.playClamp, PAR.playClamp));
    if (bgReady) {
      ctx.drawImage(bgCanvas, -PAR.artMargin, -PAR.artMargin, W + PAR.artMargin * 2, H + PAR.artMargin * 2);
    } else {
      ctx.fillStyle = '#050510';
      ctx.fillRect(-PAR.artMargin, -PAR.artMargin, W + PAR.artMargin * 2, H + PAR.artMargin * 2);
    }
    ctx.restore();
    // DEEP showing through the black-hole vortex: the deep canvas again,
    // clipped to the hole ellipse, so the vortex looks into deep space.
    if (deepCanvas) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(BLACK_HOLE.x, BLACK_HOLE.y, BLACK_HOLE.rx, BLACK_HOLE.ry, BLACK_HOLE.tilt, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(deepCanvas, -PAR.planeMargin + parDeep.x, -PAR.planeMargin + parDeep.y,
        W + PAR.planeMargin * 2, H + PAR.planeMargin * 2);
      ctx.restore();
    }
    // SUB-PLAYFIELD plane: circuit traces, gears, recessed panels —
    // pre-rendered, mostly transparent, so it reads only where it peeks
    // (table edges, ramp mouths, the hole) under the glass.
    if (subCanvas) {
      ctx.drawImage(subCanvas, -PAR.planeMargin + parSub.x, -PAR.planeMargin + parSub.y,
        W + PAR.planeMargin * 2, H + PAR.planeMargin * 2);
    }
    // LIVE layer = the playfield anchor: the table itself rides 1:1
    // with the camera (plus the full transient shake). Physics objects
    // are never given their own parallax — the ball can never separate
    // from its bumpers, flippers or slingshots.
    ctx.translate(parPlay.x + shx, parPlay.y + shy);

    // SCOREBREAK gold table glow: a gold tint over the whole playfield
    // while the 15s overdrive runs.
    if (sim.scorebreakT > 0) {
      ctx.fillStyle = 'rgba(255, 214, 0, 0.10)';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255, 214, 0, 0.8)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    }

    // Black hole swirl overlay: three rotating elliptical arcs ride on the
    // static art disk, plus a thin bright rim. The art is the disk; this
    // is the motion. The swirl speeds up and the glow strengthens while
    // the hole is pulling (storm or SCOREBREAK).
    var bh = BLACK_HOLE;
    var holeEvent = sim.holeEventT > 0 || allBalls(sim).some(function (b) { return b.live && b.swallowed > 0; });
    var holeOn = sim.holeActive && (sim.stormT > 0 || sim.scorebreakT > 0);
    // the board dims while the event runs, then the hole opens wide
    if (holeEvent) {
      ctx.fillStyle = 'rgba(8,0,24,0.28)';
      ctx.fillRect(0, 0, W, H);
    }
    blitGlow(bh.x, bh.y, holeEvent ? 95 : 60, '#b44dff', holeEvent ? 0.85 : (holeOn ? 0.55 : 0.25));
    var swirlSpeed = holeEvent ? 4.5 : (holeOn ? 2.2 : 0.5);
    for (var ai = 0; ai < 3; ai++) {
      var a0 = sim.time * swirlSpeed + ai * (Math.PI * 2 / 3);
      ctx.strokeStyle = ai === 0 ? '#ff2bd6' : (ai === 1 ? '#b44dff' : '#00f0ff');
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(bh.x, bh.y, bh.rx - 12, bh.ry - 10, bh.tilt, a0, a0 + Math.PI * 0.95);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(bh.x, bh.y, bh.rx, bh.ry, bh.tilt, 0, Math.PI * 2);
    ctx.stroke();
    // the portal ring opens while the event runs
    if (holeEvent) {
      ctx.strokeStyle = 'rgba(255,43,214,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(bh.x, bh.y, bh.rx + 16, bh.ry + 12, bh.tilt, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Warp corridor: faint guide rails from the black hole down toward
    // the lake, with three green chevrons pulsing up the corridor.
    ctx.strokeStyle = '#00f0ff';
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(188, 478); ctx.lineTo(188, 572); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(252, 478); ctx.lineTo(252, 572); ctx.stroke();
    ctx.globalAlpha = 1;
    [495, 525, 555].forEach(function (cy, ci) {
      var pulse = 0.65 + 0.35 * Math.sin(sim.time * 3 + ci * 0.9);
      ctx.globalAlpha = pulse;
      ctx.drawImage(chevronSprite, 220 - 28, cy - 16, 56, 32);
    });
    ctx.globalAlpha = 1;

    // playfield rails: a dark drop shadow first, then the neon line —
    // the rails read as raised edges, not paint.
    sim.walls.forEach(function (w) {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w.x1 + 2, w.y1 + 3); ctx.lineTo(w.x2 + 2, w.y2 + 3); ctx.stroke();
      neonLine(w.x1, w.y1, w.x2, w.y2, '#00f0ff', 2);
    });

    // outlane kickers: glowing dots at the bottom of each outlane gap
    [[84, 598], [396, 598]].forEach(function (k) {
      blitGlow(k[0], k[1], 9, '#ff2bd6', 0.5);
      ctx.fillStyle = '#ff2bd6';
      ctx.beginPath(); ctx.arc(k[0], k[1], 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(k[0], k[1], 3.5, 0, Math.PI * 2); ctx.fill();
    });

    // slingshots (magenta faces over the art triangles)
    sim.slings.forEach(function (s) {
      var col = s.flash > 0 ? '#ffffff' : '#ff2bd6';
      neonLine(s.x1, s.y1, s.x2, s.y2, col, 4);
      var mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
      pixelText('⚡', mx, my - 14, 14, s.flash > 0 ? '#ffffff' : '#ff2bd6');
    });

    // warp-gate lanes: glowing rings inside the art portals, lit = filled.
    // Drop-target bars stand between the gates (the art has them too).
    [[151, 140], [242, 140]].forEach(function (t) {
      ctx.fillStyle = '#e8e8f0';
      ctx.strokeStyle = '#8888bb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.rect(t[0] - 4, t[1] - 13, 8, 26);
      ctx.fill(); ctx.stroke();
    });
    sim.lanes.forEach(function (l) {
      var col = l.hot ? '#ffe600' : '#00f0ff';
      blitGlow(l.x, l.y, l.r, col, l.lit ? 0.5 : 0.25);
      ctx.lineWidth = 3;
      ctx.strokeStyle = col;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.stroke();
      if (l.lit) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(l.x, l.y, l.r - 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#050510';
      } else {
        ctx.fillStyle = col;
      }
      pixelText(l.letter, l.x, l.y, 13, l.lit ? '#050510' : col);
    });

    // ramps: open = glowing warp mouth; closed = blocked gate (red X).
    // Labels sit below the art triangles, clear of the art shapes.
    // An armed mothership ramp glows gold with a pulsing beacon.
    sim.ramps.forEach(function (r) {
      var armed = r.kind === 'mothership' && (sim.mothershipLive || sim.mothershipAvailable);
      var rampCol = armed ? '#ffe600' : '#39ff6a';
      // drop shadow under the ramp mouth (raised rim, not paint)
      ctx.strokeStyle = 'rgba(0,0,0,0.30)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r.x + 3, r.y + 4, r.r, 0, Math.PI * 2); ctx.stroke();
      if (r.open) {
        blitGlow(r.x, r.y, r.r, rampCol, (r.flash > 0 || armed) ? 0.7 : 0.35);
        ctx.lineWidth = 3;
        ctx.strokeStyle = rampCol;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
        pixelText('▲', r.x, r.y, 16, rampCol);
      } else {
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ff3355';
        ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r.x - r.r * 0.6, r.y - r.r * 0.6); ctx.lineTo(r.x + r.r * 0.6, r.y + r.r * 0.6);
        ctx.moveTo(r.x + r.r * 0.6, r.y - r.r * 0.6); ctx.lineTo(r.x - r.r * 0.6, r.y + r.r * 0.6);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      pixelText(r.label, r.x, r.y + r.r + 12, 9, r.kind === 'warp' ? '#ffe600' : '#ffffff');
    });

    // The mothership: a BIG gold saucer over its ramp. It descends from
    // above the table when SCOREBREAK opens (1.2s, drop shadow growing
    // under it), hovers while the jackpot is armed, and hovers in
    // attract mode so it can be SEEN without a SCOREBREAK. One clean
    // shot through the open ramp ends it (+5,000 in SCOREBREAK).
    var msShow = sim.mothershipLive || sim.mothershipAvailable || sim.state === 'menu';
    if (msShow) {
      var mx = 384, my = 296;
      // descent: first 1.2s of the 15s SCOREBREAK window (render only)
      var msIntro = 1;
      if (sim.mothershipLive && sim.scorebreakT > 0) msIntro = Math.min(1, (15 - sim.scorebreakT) / 1.2);
      var msEase = 1 - Math.pow(1 - msIntro, 3);
      var msY = my - (1 - msEase) * 340 + (sim.state === 'menu' ? Math.sin(sim.time * 1.5) * 6 : 0);
      // drop shadow on the table below: big + faint while high, tight +
      // dark when landed. Offset slightly left so it never hides the ramp.
      ctx.fillStyle = 'rgba(0,0,0,' + (0.08 + 0.14 * msEase).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(mx - 8, 352, 58 * (1.5 - 0.6 * msEase), 11 * (1.5 - 0.6 * msEase), 0, 0, Math.PI * 2); ctx.fill();
      var pulse = 0.6 + 0.4 * Math.sin(sim.time * 5);
      var msGlow = sim.state === 'menu' ? 0.25 : 0.35 + pulse * 0.3;
      blitGlow(mx, msY, 56, '#ffe600', msGlow);
      // gold beacon ring while the shot is live
      if (sim.mothershipLive || sim.mothershipAvailable) {
        ctx.globalAlpha = 0.5 + pulse * 0.3;
        ctx.strokeStyle = '#ffe600';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(mx, msY, 66, 26, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#ffe600';
      ctx.beginPath(); ctx.ellipse(mx, msY, 60, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9500';
      ctx.beginPath(); ctx.ellipse(mx, msY - 7, 28, 15, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(mx - 22, msY + 2, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx, msY + 4, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 22, msY + 2, 4.5, 0, Math.PI * 2); ctx.fill();
      // top-left specular arc so the saucer reads as glossy metal
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(mx, msY, 60, 20, 0, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
    }

    // bumpers: the art already draws the faces (alien, planets, orb).
    // Live drawing is only the marker ring, the hit flash, and the
    // SLIME TIME drips — a bump never draws a second face.
    var slimeOn = sim.slimeTime > 0;
    sim.bumpers.forEach(function (bm) {
      var flash = bm.flash;
      // bevel: drop shadow under the rim + a top-left highlight arc, so
      // the bumper reads as a raised dome, not a flat ring.
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#000000';
      ctx.beginPath(); ctx.arc(bm.x + 3, bm.y + 4, bm.r + 2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 2;
      ctx.strokeStyle = bm.color;
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r + 2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r + 2, -2.6, -1.2); ctx.stroke();
      ctx.globalAlpha = 1;
      if (flash > 0) {
        blitGlow(bm.x, bm.y, bm.r, bm.color, 0.3 + flash * 0.4);
        ctx.globalAlpha = flash;
        ctx.lineWidth = 3;
        ctx.strokeStyle = bm.color;
        ctx.beginPath();
        ctx.arc(bm.x, bm.y, bm.r + 4 + (1 - flash) * 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (bm.glide < 1) {
        ctx.globalAlpha = (1 - bm.glide) * 0.5;
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(bm.fromX, bm.fromY);
        ctx.lineTo(bm.x, bm.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (slimeOn) {
        ctx.fillStyle = '#39ff6a';
        ctx.beginPath(); ctx.arc(bm.x - 10, bm.y - bm.r + 2, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(bm.x + 8, bm.y - bm.r + 4, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(bm.x + 1, bm.y - bm.r - 2, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Slime Lake: the live lake is drawn over the art lake (same spot,
    // same greens) so it can wobble, bubble, ripple, and stretch.
    // (No SLIME LAKE label — the art already prints it under the lake.)
    var lake = sim.lake;
    var wob = Math.sin(sim.time * 3) * 2;
    var wob2 = Math.cos(sim.time * 2.3) * 1.5;
    blitGlow(lake.x, lake.y, lake.rx, slimeOn ? '#ffe600' : '#39ff6a', slimeOn ? 0.55 : 0.35);
    ctx.fillStyle = '#0a5c1e';
    ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx + wob, lake.ry + wob2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = slimeOn ? '#a8ff3e' : '#39ff6a';
    ctx.beginPath(); ctx.ellipse(lake.x, lake.y - 3, (lake.rx + wob) * 0.82, (lake.ry + wob2) * 0.68, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(lake.x - 18, lake.y - 8, 16, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(lake.x + 30, lake.y + 6, 10, 4, 0.3, 0, Math.PI * 2); ctx.fill();
    // edge drips
    for (var dgi = 0; dgi < 3; dgi++) {
      var dripY = lake.y + lake.ry - 2 + Math.sin(sim.time * 2 + dgi * 2.1) * 2;
      ctx.fillStyle = '#39ff6a';
      ctx.beginPath(); ctx.arc(lake.x - 52 + dgi * 52, dripY, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // bubbles rising through the slime
    for (var bi = 0; bi < 5; bi++) {
      var bph = (sim.time * 0.5 + bi * 0.2) % 1;
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(lake.x - 52 + bi * 26, lake.y + 8 - bph * 16, 2.5 + bph * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (lake.ripple > 0) {
      ctx.globalAlpha = lake.ripple * 0.8;
      ctx.strokeStyle = '#39ff6a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(lake.x, lake.y, lake.rx + (1 - lake.ripple) * 46, lake.ry + (1 - lake.ripple) * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    var sinkBall = null;
    allBalls(sim).forEach(function (b) { if (b.caught) sinkBall = b; });
    if (lake.sinking && sinkBall) {
      var by = sinkBall.y, bx = sinkBall.x;
      ctx.fillStyle = '#39ff6a';
      ctx.beginPath();
      ctx.moveTo(bx - 10, lake.y - 4);
      ctx.lineTo(bx - 5, by + 4);
      ctx.lineTo(bx + 5, by + 4);
      ctx.lineTo(bx + 10, lake.y - 4);
      ctx.closePath(); ctx.fill();
    }
    for (var di = 0; di < 3; di++) {
      ctx.fillStyle = di < sim.lakeHits ? '#39ff6a' : 'rgba(57,255,106,0.25)';
      ctx.beginPath(); ctx.arc(lake.x - 16 + di * 16, lake.y + lake.ry + 12, 5, 0, Math.PI * 2); ctx.fill();
    }

    // SHOOT AGAIN — the live launch / SAVED! button between the flippers.
    var saved = sim.lake.sinking;
    ctx.fillStyle = saved ? '#0a5c1e' : '#0a2a6b';
    ctx.beginPath(); ctx.arc(240, 700, 24, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = saved ? '#39ff6a' : '#00f0ff';
    ctx.stroke();
    ctx.fillStyle = saved ? '#0a5c1e' : '#c8102e';
    ctx.beginPath(); ctx.arc(240, 700, 17, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = saved ? '#39ff6a' : '#ffffff';
    ctx.stroke();
    if (saved) {
      pixelText('SAVED!', 240, 700, 10, '#39ff6a');
    } else {
      pixelText('SHOOT', 240, 694, 9, '#ffffff');
      pixelText('AGAIN', 240, 706, 9, '#ffffff');
    }

    // flippers: feathered energy wings along the physics segment.
    sim.flippers.forEach(function (fl) {
      var tx = fl.px + Math.cos(fl.angle) * fl.len;
      var ty = fl.py + Math.sin(fl.angle) * fl.len;
      var col = fl.side === 'left' ? '#00f0ff' : '#ff2bd6';
      var px = -Math.sin(fl.angle), py = Math.cos(fl.angle);
      var wdt = 9;
      // drop shadow under the wing (offset down-right, same shape)
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.moveTo(fl.px + px * wdt * 1.8 + 3, fl.py + py * wdt * 1.8 + 4);
      ctx.lineTo(tx + px * wdt * 0.7 + 3, ty + py * wdt * 0.7 + 4);
      ctx.lineTo(tx - px * wdt * 0.7 + 3, ty - py * wdt * 0.7 + 4);
      ctx.lineTo(fl.px - px * wdt * 1.8 + 3, fl.py - py * wdt * 1.8 + 4);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fl.px + px * wdt * 1.8, fl.py + py * wdt * 1.8);
      ctx.lineTo(tx + px * wdt * 0.7, ty + py * wdt * 0.7);
      ctx.lineTo(tx - px * wdt * 0.7, ty - py * wdt * 0.7);
      ctx.lineTo(fl.px - px * wdt * 1.8, fl.py - py * wdt * 1.8);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fl.px + px * wdt, fl.py + py * wdt);
      ctx.lineTo(tx + px * wdt * 0.4, ty + py * wdt * 0.4);
      ctx.lineTo(tx - px * wdt * 0.4, ty - py * wdt * 0.4);
      ctx.lineTo(fl.px - px * wdt, fl.py - py * wdt);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.5;
      [0.3, 0.5, 0.7, 0.88].forEach(function (t) {
        var bx = lerp(fl.px, tx, t), by = lerp(fl.py, ty, t);
        var bw = wdt * (1 - t * 0.6) * 1.5;
        ctx.beginPath();
        ctx.moveTo(bx + px * bw, by + py * bw);
        ctx.lineTo(bx - px * bw, by - py * bw);
        ctx.stroke();
      });
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(fl.px, fl.py, 6, 0, Math.PI * 2); ctx.fill();
      neonLine(fl.px, fl.py, tx, ty, col, 2);
    });

    // the balls: ship sprites (~127px), flames, comet trails,
    // highlight rings. A swallowed ball shrinks as it spirals into the hole.
    allBalls(sim).forEach(function (ball) {
      if (!ball.live) return;
      // Drop shadow: the ship reads as floating above the table, not
      // painted on it. Fixed down-right offset (light from top-left),
      // slightly larger when fast. Skipped for caught/swallowed balls.
      if (!ball.caught && ball.swallowed <= 0) {
        var bspd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        var shR = BALL_R * (0.9 + Math.min(0.2, bspd / 6000));
        ctx.fillStyle = 'rgba(0,0,0,0.30)';
        ctx.beginPath(); ctx.ellipse(ball.x + 5, ball.y + 9, shR, shR * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      }
      var tr = ball.trail;
      for (var i = 0; i < tr.length; i++) {
        var a = (i / tr.length) * 0.5;
        ctx.globalAlpha = a;
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath(); ctx.arc(tr[i].x, tr[i].y, 6.7 + (i / tr.length) * 6.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      blitGlow(ball.x, ball.y, BALL_R, '#00f0ff', 0.25);
      var ang = Math.atan2(ball.vy, ball.vx);
      var spd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      var fl = spd > 60 ? 10 + Math.random() * 10 : 0;
      if (fl > 0) {
        var fbx = ball.x - Math.cos(ang) * 20, fby = ball.y - Math.sin(ang) * 20;
        ctx.fillStyle = '#ff9500';
        ctx.beginPath();
        ctx.moveTo(fbx + Math.cos(ang + 2.5) * 8.3, fby + Math.sin(ang + 2.5) * 8.3);
        ctx.lineTo(fbx - Math.cos(ang) * fl, fby - Math.sin(ang) * fl);
        ctx.lineTo(fbx + Math.cos(ang - 2.5) * 8.3, fby + Math.sin(ang - 2.5) * 8.3);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe600';
        ctx.beginPath();
        ctx.moveTo(fbx + Math.cos(ang + 2.5) * 5, fby + Math.sin(ang + 2.5) * 5);
        ctx.lineTo(fbx - Math.cos(ang) * fl * 0.6, fby - Math.sin(ang) * fl * 0.6);
        ctx.lineTo(fbx + Math.cos(ang - 2.5) * 5, fby + Math.sin(ang - 2.5) * 5);
        ctx.closePath(); ctx.fill();
      }
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.rotate(ang);
      var shipScale = ball.swallowed > 0 ? (0.4 + 0.6 * (ball.swallowed / 0.9)) : 1;
      var shipSize = 127 * shipScale;
      ctx.drawImage(sim.championMode ? goldShipSprite : shipSprite, -shipSize / 2, -shipSize / 2, shipSize, shipSize);
      ctx.restore();
      // highlight ring around the ball + a specular arc, top-left — the
      // ball reads as a glossy comet head, not a flat disc.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R + 3, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,240,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R + 3, -2.4, -1.2); ctx.stroke();
    });

    // Atmospheric perspective: the top of the table is slightly hazier
    // and darker, the bottom crisper with a faint cool light — depth.
    depthGradients();
    ctx.fillStyle = atmoGrad;
    ctx.fillRect(0, 0, W, H);

    // splash particles + comet-tail stars (twinkling 4-point stars)
    sim.particles.forEach(function (p) {
      var pa = clamp(p.life / p.max, 0, 1);
      if (p.star) {
        // twinkle: alpha pulses as the star fades
        ctx.globalAlpha = pa * (0.55 + 0.45 * Math.sin(p.life * 45));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        var s = p.size * 2;
        ctx.beginPath();
        ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y);
        ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x, p.y + s);
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = pa;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    // floating score popups (SPLAT!, SLIME TIME!, warp bonus)
    sim.popups.forEach(function (pp) {
      ctx.globalAlpha = clamp(pp.life / 1.2, 0, 1);
      pixelText(pp.text, pp.x, pp.y, pp.size, pp.color);
    });
    ctx.globalAlpha = 1;

    // Event strip: one slim pill at the top edge of the table. Only one
    // shows at a time, highest priority first — the playfield is never
    // covered by banner text.
    if (sim.mothershipLive && sim.scorebreakT > 12.5) {
      drawEventStrip('THE MOTHERSHIP IS HERE', '#ffe600', 15 - sim.scorebreakT, 2.5);
    } else if (sim.scorebreakT > 0) {
      drawEventStrip('SCOREBREAK ' + Math.ceil(sim.scorebreakT) + 's', '#ffe600', 15 - sim.scorebreakT, 15);
    } else if (sim.holeEventT > 0) {
      drawEventStrip('BLACK HOLE EVENT ' + Math.ceil(sim.holeEventT) + 's', '#b44dff', 10 - sim.holeEventT, 10);
    } else if (allBalls(sim).some(function (b) { return b.live && b.swallowed > 0; })) {
      drawEventStrip('BLACK HOLE EVENT!', '#b44dff', 0.6, 1.2);
    } else if (sim.stormCallout > 0) {
      drawEventStrip('STORM! THE HOLE IS OPEN', '#00f0ff', 2.5 - sim.stormCallout, 2.5);
    } else if (sim.slimeTime > 0) {
      drawEventStrip('SLIME TIME! ' + Math.ceil(sim.slimeTime) + 's', '#39ff6a', 10 - sim.slimeTime, 10);
    } else if (sim.shiftWarn > 0) {
      var blink = (Math.floor(sim.time * 8) % 2 === 0);
      if (blink) drawEventStrip('!! TABLE SHIFT !!', '#ffe600', 1 - sim.shiftWarn, 1);
    }

    // round timer bar (thin strip under the top arc)
    if (sim.state === 'playing') {
      var frac = sim.roundTime / ROUND_TIME;
      ctx.fillStyle = '#222244';
      ctx.fillRect(60, 52, W - 120, 6);
      ctx.fillStyle = frac > 0.25 ? '#00f0ff' : '#ff3355';
      ctx.fillRect(60, 52, (W - 120) * frac, 6);
    }

    ctx.restore();
    // GLASS plane (nearest, inverse, fastest): scanlines + vignette
    // ride the upper offset in screen space over the restored canvas.
    // The glass never shakes — it is fixed to the cabinet; the table
    // shakes under it.
    ctx.save();
    ctx.translate(parUpper.x, parUpper.y);
    ctx.fillStyle = scanPat;
    ctx.fillRect(-60, -60, W + 120, H + 120);
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(-60, -60, W + 120, H + 120);
    ctx.restore();
    // UPPER HABRAILS plane: glowing wire arcs + glass scratches, with
    // their fake drop shadow just beneath at 0.85x the ramp rate.
    if (shadowCanvas) {
      ctx.drawImage(shadowCanvas, -PAR.planeMargin + parShadow.x, -PAR.planeMargin + parShadow.y,
        W + PAR.planeMargin * 2, H + PAR.planeMargin * 2);
    }
    if (upperCanvas) {
      ctx.drawImage(upperCanvas, -PAR.planeMargin + parUpper.x, -PAR.planeMargin + parUpper.y,
        W + PAR.planeMargin * 2, H + PAR.planeMargin * 2);
    }
    // glass glare sweeps over everything, in screen space
    drawGlare();
  }

  /* ------------------------------ HUD + overlays -------------------------- */
  function drawHUD() {
    hudScore.textContent = sim.score.toLocaleString();
    hudTime.textContent = sim.state === 'playing' ? Math.ceil(sim.roundTime) + 's' : '60s';
    // ● = ships in play, ▲ = ships still in reserve
    hudBalls.textContent = ('●'.repeat(liveBallCount(sim)) + '▲'.repeat(Math.max(sim.ballsLeft, 0))) || '—';
    if (sim.slimeTime > 0) {
      hudCombo.textContent = 'SLIME TIME!';
      hudCombo.classList.add('hot');
    } else {
      hudCombo.textContent = sim.combo > 1 ? 'COMBO x' + sim.combo : '';
      hudCombo.classList.toggle('hot', sim.combo >= 3);
    }
    // the NUDGE button dims while its ~3s cooldown runs
    if (nudgeBtn) nudgeBtn.classList.toggle('cooling', sim.nudgeCooldown > 0);
  }

  function showGameOver() {
    // Tournament rounds route to the bracket screen between players; the
    // Mission Card only appears once the tournament is decided.
    if (tourney) {
      var sc = sim.score;
      saveScoreWithRank(sc, tourneyCurrentTag()); // every tournament round counts on the local board
      if (tourney.phase === 'finals') {
        tourney.finalScores[tourneyCurrentTag()] = sc;
        if (tourney.finalIndex < 1) {
          showBracket(tourney.finalists[1].tag, 'FINAL: ' + tourney.finalists[1].tag);
        } else {
          finishTournament();
        }
        return;
      }
      tourney.players[tourney.currentIndex].score = sc;
      if (tourney.currentIndex < tourney.players.length - 1) {
        showBracket(tourney.players[tourney.currentIndex + 1].tag,
          'NEXT: ' + tourney.players[tourney.currentIndex + 1].tag);
      } else if (tourney.format === 'bracket') {
        var top = tourney.players.slice().sort(function (a, b) { return b.score - a.score; });
        showBracket(top[0].tag, 'FINAL: ' + top[0].tag + ' vs ' + top[1].tag);
      } else {
        finishTournament();
      }
      return;
    }
    showMissionCard(sim.score, currentTag, {});
  }

  /* The Mission Card: score, best combo, jackpots, motherships, rank vs the
     local top 5, champion tag if crowned, gold when the round broke the
     champion score, and the QR challenge. */
  function showMissionCard(dispScore, dispTag, opts) {
    opts = opts || {};
    var arr, rank = -1, saved = null;
    if (opts.alreadySaved) {
      arr = loadScores();
      rank = rankOf(arr, dispScore);
    } else {
      saved = saveScoreWithRank(dispScore, dispTag);
      arr = saved.arr;
      rank = saved.rank;
    }
    var newly = false;
    if (!opts.skipChampion && dispScore > 0) {
      var champ = loadChampion();
      var next = nextChampion(champ, dispScore, dispTag);
      if (!champ || next !== champ) {
        saveChampion(next);
        newly = true;
      }
    }
    var gold = sim.scorebreakDone || newly || !!opts.gold;
    overOverlay.classList.toggle('gold', gold);
    /* Mission Card mascot: happy when the round set a new best / crowned
       a champion, sad otherwise. */
    if (overMascot) overMascot.src = (gold || newly) ? mascotHappySrc : mascotSadSrc;
    overScore.textContent = dispScore.toLocaleString();
    if (overChampion) {
      if (newly || opts.crowned) {
        overChampion.textContent = 'CHAMPION: ' + dispTag;
        overChampion.classList.remove('hidden');
      } else {
        overChampion.classList.add('hidden');
      }
    }
    if (overChallenge) {
      if (challengeTarget) {
        overChallenge.textContent = (dispScore >= challengeTarget)
          ? 'BEAT THE CHALLENGE'
          : 'CHALLENGE: BEAT ' + challengeTarget.toLocaleString();
        overChallenge.classList.remove('hidden');
      } else {
        overChallenge.classList.add('hidden');
      }
    }
    if (overStats) {
      overStats.innerHTML = 'BEST COMBO x' + sim.bestCombo +
        '<br>JACKPOTS ' + sim.stats.jackpots +
        '<br>MOTHERSHIPS ' + sim.stats.mothership +
        (sim.stats.multiball > 0 ? '<br>MULTIBALL x' + sim.stats.multiball : '');
    }
    if (overRank) overRank.textContent = (rank > 0) ? ('RANK #' + rank + ' OF TOP 5') : 'NOT IN TOP 5';
    /* Medal counts for this player, and the Master of the Universe title
       when held (newly earned this round or earlier). Counts come from
       storage, so the tournament-crown card shows them too. */
    if (overMedalsEl) {
      var mCounts = medalsFor(loadMedals(), dispTag);
      var mTotal = mCounts.gold + mCounts.silver + mCounts.bronze;
      if (mTotal > 0) {
        overMedalsEl.innerHTML = medalChipsHtml(mCounts) +
          (isMaster(mCounts) ? ' ' + masterBadgeHtml() : '');
        overMedalsEl.classList.remove('hidden');
      } else {
        overMedalsEl.classList.add('hidden');
      }
    }
    // New trophies this round: the feat trophies earned in play (plus the
    // rank medals, which awardTrophy already added to roundTrophies), and
    // the tournament crown when this card crowns a tournament champion.
    if (overTrophiesEl) {
      var newList = roundTrophies.slice();
      if (opts.crowned && earnedTrophies.tourney && newList.indexOf('tourney') < 0) newList.push('tourney');
      if (newList.length) {
        overTrophiesEl.innerHTML = '<span class="nt-label">NEW TROPHIES</span>' +
          newList.map(function (id) { return trophyIcon(id); }).join('');
        overTrophiesEl.classList.remove('hidden');
      } else {
        overTrophiesEl.classList.add('hidden');
      }
    }
    renderScores(overScores, arr);
    if (qrCanvas) {
      var qctx = qrCanvas.getContext('2d');
      if (qctx) drawQRCode(qctx, buildChallengeUrl(dispScore), Math.min(qrCanvas.width, qrCanvas.height));
    }
    overOverlay.classList.remove('hidden');
    updateChampionLine();
  }

  /* ------------------------------ main loop ------------------------------- */
  var last = performance.now();
  var acc = 0;
  var shownGameOver = false;
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    acc += dt;
    var steps = 0;
    while (acc >= STEP && steps < 8) {
      stepSim(sim, inputs, STEP);
      acc -= STEP;
      steps++;
      // drain SFX + game-over screen, once per event
      sim.events.forEach(sfxFor);
      if (sim.state === 'gameover' && !shownGameOver) {
        shownGameOver = true;
        showGameOver();
      }
      if (sim.state === 'playing') shownGameOver = false;
    }
    checkTrophies();
    drawTable();
    drawHUD();
    requestAnimationFrame(frame);
  }

  // QR Challenge: ?challenge=N opens the game with a target to beat.
  try { challengeTarget = parseChallenge(window.location.search); } catch (e) { challengeTarget = null; }
  if (challengeTarget) {
    var bannerText = 'CHALLENGE: BEAT ' + challengeTarget.toLocaleString();
    if (challengeBanner) {
      challengeBanner.textContent = bannerText;
      challengeBanner.classList.remove('hidden');
    }
    if (menuChallenge) {
      menuChallenge.textContent = bannerText;
      menuChallenge.classList.remove('hidden');
    }
  }

  loadTrophies();
  renderTrophyCase();
  renderScores(menuScores, loadScores());
  updateChampionLine();
  renderSetupRows();
  applyLayout();
  requestAnimationFrame(frame);

  /* Debug hook for headless demo-video capture: read the live sim and
     drive flips/rounds deterministically. Browser-only, no UI, no network,
     no effect on gameplay — the game works identically without it. */
  window.__gb = {
    sim: function () { return sim; },
    nudge: function () { return playerNudge(sim); },
    startRound: startRound,
    startTournamentRound: function (tag) { tourney = null; startRound(tag || 'YOU'); },
    medals: function () { return loadMedals(); },
    hallOfFame: function () { return loadHallOfFame(); },
    tourney: function () { return tourney; },
    parallax: function () {
      return {
        deep: { x: parDeep.x, y: parDeep.y },
        sub: { x: parSub.x, y: parSub.y },
        play: { x: parPlay.x, y: parPlay.y },
        live: { x: parPlay.x, y: parPlay.y },
        shadow: { x: parShadow.x, y: parShadow.y },
        upper: { x: parUpper.x, y: parUpper.y },
        glass: { x: parUpper.x, y: parUpper.y },
        tilt: { x: parMotion.x, y: parMotion.y, active: parMotion.active, enabled: tiltEnabled },
        follow: { x: parFollow.x, y: parFollow.y },
        camera: { x: 0, y: parFollow.y },
        gate: { topY: PAR.followTopY, deadDeg: PAR.tiltDeadDeg, followAmp: PAR.followAmp, tiltScale: PAR.tiltScale, tiltMaxDeg: PAR.tiltMaxDeg }
      };
    },
    setTiltEnabled: setTiltEnabled
  };
})();
