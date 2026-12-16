/* Live Life Health Care Lab — Canvas image card renderer
   Generates large, crisp PNG cards for test/profile estimates, profiles, and lab contact info. */
(() => {
  "use strict";

  const C = {
    paper: "#F1F3EC",
    paperDeep: "#E5E9DD",
    surface: "#FBFCF7",
    surface2: "#E8EDE2",
    ink: "#0E2118",
    ink2: "#2C4035",
    muted: "#53665A",
    line: "#D4DCCE",
    line2: "#BFCAC0",
    brand: "#0B4F38",
    brandDeep: "#0B2C21",
    brandSoft: "#E3EEE6",
    lime: "#8FD3AF",
    cream: "#F4F7EC",
    warn: "#6E4A0E",
    warnBg: "#F6ECD5",
    warnLine: "#E6D3A8",
  };

  const FONT_SANS = '"Anek Tamil", "Noto Sans Tamil", system-ui, -apple-system, sans-serif';
  const FONT_MONO = '"IBM Plex Mono", ui-monospace, "Roboto Mono", monospace';
  const CARD_W = 540;
  const SCALE = 2;

  const money = (v) => "₹" + Number(v || 0).toLocaleString("en-IN");
  const priceLabel = (item) => money(item.price) + (item.note ? "+" : "");

  async function ensureFonts() {
    if (!document.fonts) return;
    const timeout = new Promise((r) => setTimeout(r, 250));
    try {
      await Promise.race([document.fonts.ready, timeout]);
    } catch {}
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const maxR = Math.max(0, Math.min(w / 2, h / 2));
    const clampR = (v) => Math.max(0, Math.min(Number(v) || 0, maxR));
    const rad = typeof r === "number"
      ? { tl: clampR(r), tr: clampR(r), br: clampR(r), bl: clampR(r) }
      : { tl: clampR(r.tl), tr: clampR(r.tr), br: clampR(r.br), bl: clampR(r.bl) };
    ctx.beginPath();
    ctx.moveTo(x + rad.tl, y);
    ctx.lineTo(x + w - rad.tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad.tr);
    ctx.lineTo(x + w, y + h - rad.br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad.br, y + h);
    ctx.lineTo(x + rad.bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad.bl);
    ctx.lineTo(x, y + rad.tl);
    ctx.quadraticCurveTo(x, y, x + rad.tl, y);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) {
    roundRectPath(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function wrapLines(ctx, text, maxWidth) {
    const clean = String(text || "").trim();
    if (!clean) return [];
    const words = clean.split(/\s+/);
    const lines = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function dateStamp() {
    try {
      return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function createMeasureCtx() {
    const canvas = document.createElement("canvas");
    canvas.width = 10;
    canvas.height = 10;
    return canvas.getContext("2d");
  }

  function createOutputCanvas(height) {
    const canvas = document.createElement("canvas");
    canvas.width = CARD_W * SCALE;
    canvas.height = Math.ceil(height * SCALE);
    const ctx = canvas.getContext("2d");
    ctx.scale(SCALE, SCALE);
    ctx.textBaseline = "top";
    return { canvas, ctx };
  }

  function drawHeader(ctx, lab, badgeText, rightSub) {
    const pad = 20;
    const h = 102;
    fillRoundRect(ctx, 0, 0, CARD_W, h, 0, C.brandDeep);

    // LL mark
    fillRoundRect(ctx, pad, 25, 48, 48, 12, "rgba(244, 247, 236, 0.06)", "rgba(244, 247, 236, 0.24)", 1);
    ctx.fillStyle = C.cream;
    ctx.font = `700 17px ${FONT_SANS}`;
    ctx.textAlign = "center";
    ctx.fillText("LL", pad + 24, 38);
    ctx.fillStyle = C.lime;
    ctx.fillRect(pad + 12, 62, 24, 2.5);

    // Badge width first so lab title never collides with badge
    ctx.font = `500 11px ${FONT_MONO}`;
    const pillW = Math.max(100, ctx.measureText(badgeText).width + 24);
    const pillX = CARD_W - pad - pillW;

    ctx.textAlign = "left";
    ctx.fillStyle = C.cream;
    ctx.font = `600 18.5px ${FONT_SANS}`;
    const labName = lab?.name || "Live Life Health Care Lab";
    const maxNameW = pillX - (pad + 60) - 12;
    const nameLines = wrapLines(ctx, labName, maxNameW).slice(0, 2);
    let ny = nameLines.length > 1 ? 22 : 29;
    for (const line of nameLines) {
      ctx.fillText(line, pad + 60, ny);
      ny += 21;
    }

    ctx.fillStyle = "rgba(244, 247, 236, 0.78)";
    ctx.font = `400 12.5px ${FONT_SANS}`;
    const shortPlace = (lab?.place || "Udumalpet").split(",")[0].trim();
    const sub = [shortPlace, lab?.placeTamil || ""].filter(Boolean).join(" · ");
    ctx.fillText(sub, pad + 60, nameLines.length > 1 ? 66 : 55);

    // Right badge
    fillRoundRect(ctx, pillX, 26, pillW, 25, 999, "rgba(143, 211, 175, 0.14)", "rgba(143, 211, 175, 0.4)", 1);
    ctx.fillStyle = C.lime;
    ctx.textAlign = "center";
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillText(badgeText, pillX + pillW / 2, 33);

    if (rightSub) {
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(244, 247, 236, 0.68)";
      ctx.font = `400 11px ${FONT_MONO}`;
      ctx.fillText(rightSub, CARD_W - pad, 59);
    }

    ctx.textAlign = "left";
    return h;
  }

  function measureFooter(ctx, lab) {
    const pad = 20;
    const maxW = CARD_W - pad * 2;
    let h = 16;
    if (lab?.address) {
      ctx.font = `500 13px ${FONT_SANS}`;
      h += wrapLines(ctx, lab.address, maxW).length * 18;
    }
    if (lab?.addressTamil) {
      ctx.font = `400 12.5px ${FONT_SANS}`;
      h += wrapLines(ctx, lab.addressTamil, maxW).length * 18 + 3;
    }
    if (lab?.inCharge) {
      ctx.font = `400 12px ${FONT_SANS}`;
      h += wrapLines(ctx, lab.inCharge, maxW).length * 17 + 5;
    }
    if (lab?.phones?.length) {
      h += 38;
    }
    h += 22;
    return h;
  }

  function drawFooter(ctx, y, lab) {
    const pad = 20;
    const maxW = CARD_W - pad * 2;
    let cy = y + 14;

    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(CARD_W - pad, y);
    ctx.stroke();

    if (lab?.address) {
      ctx.fillStyle = C.ink2;
      ctx.font = `500 13px ${FONT_SANS}`;
      for (const line of wrapLines(ctx, lab.address, maxW)) {
        ctx.fillText(line, pad, cy);
        cy += 18;
      }
    }
    if (lab?.addressTamil) {
      cy += 3;
      ctx.fillStyle = C.muted;
      ctx.font = `400 12.5px ${FONT_SANS}`;
      for (const line of wrapLines(ctx, lab.addressTamil, maxW)) {
        ctx.fillText(line, pad, cy);
        cy += 18;
      }
    }

    if (lab?.inCharge) {
      cy += 5;
      ctx.fillStyle = C.muted;
      ctx.font = `400 12px ${FONT_SANS}`;
      for (const line of wrapLines(ctx, lab.inCharge, maxW)) {
        ctx.fillText(line, pad, cy);
        cy += 17;
      }
    }

    if (lab?.phones?.length) {
      cy += 9;
      let px = pad;
      ctx.font = `500 12.5px ${FONT_MONO}`;
      for (const num of lab.phones) {
        const label = String(num).trim();
        const pw = ctx.measureText(label).width + 22;
        if (px + pw > CARD_W - pad) break;
        fillRoundRect(ctx, px, cy, pw, 27, 999, C.surface, C.line2, 1);
        ctx.fillStyle = C.brand;
        ctx.fillText(label, px + 11, cy + 7);
        px += pw + 8;
      }
      cy += 32;
    }

    const tickY = cy + 10;
    ctx.fillStyle = C.line2;
    for (let tx = 0; tx < CARD_W; tx += 9) {
      ctx.fillRect(tx, tickY, 2, 9);
    }
    return tickY + 14;
  }

  async function canvasToResult(canvas) {
    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.split(",")[1] || "";
    let blob = null;
    if (base64) {
      try {
        const bin = atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        blob = new Blob([bytes], { type: "image/png" });
      } catch {}
    }
    return { dataUrl, base64, blob };
  }

  async function renderCartCard({ lab, groups, totalText, totalCount, noted, hasFasting }) {
    await ensureFonts();
    const mctx = createMeasureCtx();
    const cardX = 16;
    const cardW = CARD_W - cardX * 2;
    const innerPad = 16;
    const priceColW = 104;
    const textMaxW = cardW - innerPad * 2 - priceColW - 10;
    const fullInnerW = cardW - innerPad * 2;

    let bodyH = 50;
    const groupLayouts = [];
    for (const key of ["inhouse", "outsource"]) {
      const items = groups[key] || [];
      if (!items.length) continue;
      bodyH += 40;
      const rows = [];
      for (const item of items) {
        mctx.font = `600 15.5px ${FONT_SANS}`;
        const lines = wrapLines(mctx, item.name, textMaxW);
        let pkgSubH = 0;
        const pkgGroupLayouts = [];

        if (item.kind === "package" && Array.isArray(item.groups) && item.groups.length) {
          pkgSubH += 6;
          for (const g of item.groups) {
            mctx.font = `600 12.5px ${FONT_SANS}`;
            const gTitleLines = wrapLines(mctx, g.title, fullInnerW - 22);
            mctx.font = `400 12px ${FONT_SANS}`;
            const gDetailLines = wrapLines(mctx, g.detail, fullInnerW - 22);
            const gh = gTitleLines.length * 16 + gDetailLines.length * 16 + 7;
            pkgSubH += gh;
            pkgGroupLayouts.push({ gTitleLines, gDetailLines, gh });
          }
          pkgSubH += 10;
        }

        const headerRowH = 18 + Math.max(1, lines.length) * 21 + 12;
        const rowH = headerRowH + pkgSubH;
        bodyH += rowH;
        rows.push({ item, lines, headerRowH, pkgSubH, pkgGroupLayouts, rowH });
      }
      groupLayouts.push({ key, items, rows });
    }

    const notes = [];
    if (hasFasting) notes.push("Fasting: 10–12 hours without food is required for included profile(s).");
    if (noted && noted.length) {
      notes.push(...noted.map((it) => `${it.name}: ${money(it.price)} base rate (${it.note}).`));
    }
    const noteText = notes.join(" ");
    let noteLines = [];
    let noteBoxH = 0;
    if (noteText) {
      mctx.font = `400 12px ${FONT_SANS}`;
      noteLines = wrapLines(mctx, noteText, fullInnerW - 22);
      noteBoxH = noteLines.length * 16 + 18;
      bodyH += noteBoxH + 12;
    }

    bodyH += 72; // total box + bottom padding

    const footerH = measureFooter(mctx, lab);
    const totalH = 102 + 16 + bodyH + 16 + footerH;

    const { canvas, ctx } = createOutputCanvas(totalH);
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, CARD_W, totalH);

    let y = drawHeader(ctx, lab, "TEST ESTIMATE", dateStamp());
    y += 16;

    fillRoundRect(ctx, cardX, y, cardW, bodyH, 16, C.surface, C.line, 1);

    // Summary strip
    ctx.fillStyle = C.muted;
    ctx.font = `500 11.5px ${FONT_MONO}`;
    const summaryLabel = `${totalCount} ${totalCount === 1 ? "ITEM" : "ITEMS"} SELECTED`;
    ctx.fillText(summaryLabel, cardX + innerPad, y + 18);

    ctx.textAlign = "right";
    ctx.fillStyle = C.brand;
    ctx.font = `500 13px ${FONT_MONO}`;
    ctx.fillText(`TOTAL ${totalText}`, cardX + cardW - innerPad, y + 17);
    ctx.textAlign = "left";

    let cy = y + 46;

    for (const grp of groupLayouts) {
      fillRoundRect(ctx, cardX + 10, cy, cardW - 20, 28, 7, C.surface2);
      ctx.fillStyle = C.ink;
      ctx.font = `500 11px ${FONT_MONO}`;
      const gTitle = grp.key === "outsource" ? `OUTSOURCE (${grp.items.length})` : `IN-HOUSE (${grp.items.length})`;
      ctx.fillText(gTitle, cardX + innerPad, cy + 8);

      const gSum = grp.items.reduce((s, it) => s + (Number(it.price) || 0), 0);
      const gPlus = grp.items.some((it) => it.note) ? "+" : "";
      ctx.textAlign = "right";
      ctx.fillStyle = C.ink2;
      ctx.fillText(`${money(gSum)}${gPlus}`, cardX + cardW - innerPad, cy + 8);
      ctx.textAlign = "left";
      cy += 38;

      grp.rows.forEach((row, idx) => {
        const it = row.item;
        const meta = it.kind === "package"
          ? `PROFILE · ${it.count ? `${it.count} ${it.unit}` : "Health panel"}`
          : [it.code, it.cat, it.duration ? `Report: ${it.duration}` : ""].filter(Boolean).join(" · ");

        ctx.fillStyle = (it.plan === "outsource" && it.duration) || it.kind === "package" ? C.brand : C.muted;
        ctx.font = `500 10.5px ${FONT_MONO}`;
        const metaLines = wrapLines(ctx, meta.toUpperCase(), textMaxW);
        ctx.fillText(metaLines[0] || "", cardX + innerPad, cy + 2);

        ctx.fillStyle = C.ink;
        ctx.font = `600 15.5px ${FONT_SANS}`;
        let ny = cy + 18;
        for (const line of row.lines) {
          ctx.fillText(line, cardX + innerPad, ny);
          ny += 21;
        }

        // Price on right
        ctx.textAlign = "right";
        ctx.fillStyle = C.ink;
        ctx.font = `500 17px ${FONT_MONO}`;
        ctx.fillText(priceLabel(it), cardX + cardW - innerPad, cy + 16);
        if (it.ourRate) {
          ctx.fillStyle = C.brand;
          ctx.font = `500 9.5px ${FONT_MONO}`;
          ctx.fillText("MRP", cardX + cardW - innerPad, cy + 2);
        }
        ctx.textAlign = "left";

        // Full breakdown inside the profile/package if present
        if (row.pkgGroupLayouts.length) {
          const boxY = cy + row.headerRowH - 4;
          const boxH = row.pkgSubH - 6;
          fillRoundRect(ctx, cardX + innerPad, boxY, fullInnerW, boxH, 10, C.paper, C.line, 1);
          let gy = boxY + 9;
          for (const g of row.pkgGroupLayouts) {
            ctx.fillStyle = C.ink;
            ctx.font = `600 12.5px ${FONT_SANS}`;
            for (const tl of g.gTitleLines) {
              ctx.fillText(tl, cardX + innerPad + 11, gy);
              gy += 16;
            }
            ctx.fillStyle = C.ink2;
            ctx.font = `400 12px ${FONT_SANS}`;
            for (const dl of g.gDetailLines) {
              ctx.fillText(dl, cardX + innerPad + 11, gy);
              gy += 16;
            }
            gy += 7;
          }
        }

        cy += row.rowH;
        if (idx < grp.rows.length - 1) {
          ctx.strokeStyle = C.line;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cardX + innerPad, cy - 5);
          ctx.lineTo(cardX + cardW - innerPad, cy - 5);
          ctx.stroke();
        }
      });
    }

    if (noteBoxH) {
      cy += 4;
      fillRoundRect(ctx, cardX + innerPad, cy, fullInnerW, noteBoxH, 10, C.warnBg, C.warnLine, 1);
      ctx.fillStyle = C.warn;
      ctx.font = `400 12px ${FONT_SANS}`;
      let ny = cy + 9;
      for (const line of noteLines) {
        ctx.fillText(line, cardX + innerPad + 11, ny);
        ny += 16;
      }
      cy += noteBoxH + 10;
    }

    // Total bar
    cy += 4;
    fillRoundRect(ctx, cardX + innerPad, cy, fullInnerW, 54, 11, C.brandSoft, C.line2, 1);
    ctx.fillStyle = C.brand;
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillText("ESTIMATED TOTAL", cardX + innerPad + 14, cy + 12);
    ctx.fillStyle = C.muted;
    ctx.font = `400 11px ${FONT_SANS}`;
    ctx.fillText(`${totalCount} ${totalCount === 1 ? "item" : "items"}`, cardX + innerPad + 14, cy + 28);

    ctx.textAlign = "right";
    ctx.fillStyle = C.brandDeep;
    ctx.font = `500 26px ${FONT_MONO}`;
    ctx.fillText(totalText, cardX + cardW - innerPad - 14, cy + 13);
    ctx.textAlign = "left";

    y += bodyH + 16;
    drawFooter(ctx, y, lab);

    return canvasToResult(canvas);
  }

  async function renderItemCard({ lab, item }) {
    await ensureFonts();
    const mctx = createMeasureCtx();
    const cardX = 16;
    const cardW = CARD_W - cardX * 2;
    const innerPad = 18;
    const maxW = cardW - innerPad * 2;

    const isPkg = item.kind === "package";
    const badge = isPkg ? "PROFILE DETAILS" : (item.plan === "outsource" ? "OUTSOURCE TEST" : "IN-HOUSE TEST");

    mctx.font = `700 20px ${FONT_SANS}`;
    const titleLines = wrapLines(mctx, isPkg ? (item.short || item.name) : item.name, maxW);
    let bodyH = 22 + titleLines.length * 26 + 44;

    let fastLines = [];
    if (isPkg && item.fasting) {
      mctx.font = `500 12.5px ${FONT_SANS}`;
      fastLines = wrapLines(mctx, "10–12 hours of fasting is essential for this profile.", maxW - 22);
      bodyH += fastLines.length * 17 + 24;
    }

    const detailRows = [];
    if (isPkg) {
      const groups = item.groups || [];
      for (const g of groups) {
        mctx.font = `600 13.5px ${FONT_SANS}`;
        const tLines = wrapLines(mctx, g.title, maxW);
        mctx.font = `400 12.5px ${FONT_SANS}`;
        const dLines = wrapLines(mctx, g.detail, maxW);
        const rh = tLines.length * 18 + dLines.length * 17 + 12;
        bodyH += rh;
        detailRows.push({ tLines, dLines, rh });
      }
    } else {
      const facts = [
        ["Plan", item.plan === "outsource" ? "Outsource · Partner lab" : "In-house · Our lab"],
        ["Category", item.cat],
        ["Report time", item.duration],
        ["Sample", item.sample],
        ["Method", item.method],
        ["Volume", item.volume],
        ["Schedule", item.schedule],
        ["Price note", item.note],
      ].filter(([, v]) => v && String(v).trim() && String(v).trim() !== "-");

      for (const [k, v] of facts) {
        mctx.font = `500 13.5px ${FONT_SANS}`;
        const vLines = wrapLines(mctx, v, maxW - 125);
        const rh = Math.max(28, vLines.length * 19 + 12);
        bodyH += rh;
        detailRows.push({ k, vLines, rh });
      }
    }

    bodyH += 16;
    const footerH = measureFooter(mctx, lab);
    const totalH = 102 + 16 + bodyH + 16 + footerH;

    const { canvas, ctx } = createOutputCanvas(totalH);
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, CARD_W, totalH);

    let y = drawHeader(ctx, lab, badge, dateStamp());
    y += 16;

    fillRoundRect(ctx, cardX, y, cardW, bodyH, 16, C.surface, C.line, 1);

    let cy = y + 18;
    ctx.fillStyle = C.ink;
    ctx.font = `700 20px ${FONT_SANS}`;
    for (const line of titleLines) {
      ctx.fillText(line, cardX + innerPad, cy);
      cy += 26;
    }

    cy += 5;
    const subMeta = isPkg
      ? (item.count ? `${item.count} ${item.unit}` : "Health panel")
      : [item.code, item.cat, item.ourRate ? "MRP" : ""].filter(Boolean).join(" · ");
    ctx.fillStyle = C.muted;
    ctx.font = `500 11.5px ${FONT_MONO}`;
    ctx.fillText(subMeta.toUpperCase(), cardX + innerPad, cy + 5);

    ctx.textAlign = "right";
    ctx.fillStyle = C.brandDeep;
    ctx.font = `500 25px ${FONT_MONO}`;
    ctx.fillText(priceLabel(item), cardX + cardW - innerPad, cy - 3);
    ctx.textAlign = "left";
    cy += 34;

    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + innerPad, cy);
    ctx.lineTo(cardX + cardW - innerPad, cy);
    ctx.stroke();
    cy += 12;

    if (fastLines.length) {
      const fh = fastLines.length * 17 + 16;
      fillRoundRect(ctx, cardX + innerPad, cy, maxW, fh, 9, C.warnBg, C.warnLine, 1);
      ctx.fillStyle = C.warn;
      ctx.font = `500 12.5px ${FONT_SANS}`;
      let fy = cy + 8;
      for (const line of fastLines) {
        ctx.fillText(line, cardX + innerPad + 11, fy);
        fy += 17;
      }
      cy += fh + 12;
    }

    if (isPkg) {
      detailRows.forEach((row, idx) => {
        ctx.fillStyle = C.ink;
        ctx.font = `600 13.5px ${FONT_SANS}`;
        for (const tl of row.tLines) {
          ctx.fillText(tl, cardX + innerPad, cy);
          cy += 18;
        }
        ctx.fillStyle = C.ink2;
        ctx.font = `400 12.5px ${FONT_SANS}`;
        for (const dl of row.dLines) {
          ctx.fillText(dl, cardX + innerPad, cy);
          cy += 17;
        }
        cy += 10;
        if (idx < detailRows.length - 1) {
          ctx.strokeStyle = C.line;
          ctx.beginPath();
          ctx.moveTo(cardX + innerPad, cy - 4);
          ctx.lineTo(cardX + cardW - innerPad, cy - 4);
          ctx.stroke();
          cy += 2;
        }
      });
    } else {
      detailRows.forEach((row, idx) => {
        ctx.fillStyle = C.muted;
        ctx.font = `500 10.5px ${FONT_MONO}`;
        ctx.fillText(row.k.toUpperCase(), cardX + innerPad, cy + 4);

        ctx.textAlign = "right";
        ctx.fillStyle = C.ink;
        ctx.font = `500 13.5px ${FONT_SANS}`;
        let vy = cy + 2;
        for (const vl of row.vLines) {
          ctx.fillText(vl, cardX + cardW - innerPad, vy);
          vy += 19;
        }
        ctx.textAlign = "left";
        cy += row.rh;
        if (idx < detailRows.length - 1) {
          ctx.strokeStyle = C.line;
          ctx.beginPath();
          ctx.moveTo(cardX + innerPad, cy - 3);
          ctx.lineTo(cardX + cardW - innerPad, cy - 3);
          ctx.stroke();
        }
      });
    }

    y += bodyH + 16;
    drawFooter(ctx, y, lab);

    return canvasToResult(canvas);
  }

  window.LiveLifeShareCard = {
    renderCartCard,
    renderItemCard,
  };
})();
