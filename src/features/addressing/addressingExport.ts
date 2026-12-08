import type { Project } from "../../domain/model";
import { formatIpMask } from "../../domain/addressing";
import { hostDns, vlanPlan, type PlanHost, type VlanSheet } from "../../domain/vlanPlan";
import { t, type Language } from "../../i18n";
import { download, fileName } from "../../shared/lib/download";
import { col, textCell, xlsxWorkbook } from "../../shared/lib/xlsx";
import { issueParts } from "./issues";

/** Cell styles of `styles` below: header band, text, title, warning, bold label. */
const HEADER = 1;
const TEXT = 2;
const TITLE = 3;
const WARNING = 4;
const LABEL = 5;

const words = {
  fr: {
    overview: "VLAN",
    outside: "Hors VLAN",
    all: "Toutes les adresses",
    plan: "Plan d’adressage",
    exported: "Exporté le",
    overviewHeaders: [
      "VLAN",
      "Nom",
      "Description",
      "Adresse réseau",
      "Début de plage",
      "Fin de plage",
      "Passerelle",
      "Diffusion",
      "Masque",
      "Hôtes disponibles",
    ],
    facts: {
      description: "Description",
      network: "Adresse réseau",
      mask: "Masque",
      range: "Plage",
      gateway: "Passerelle",
      broadcast: "Diffusion",
      hosts: "Hôtes disponibles",
      dns1: "DNS primaire",
      dns2: "DNS secondaire",
    },
    reserved: "Adresses réservées",
    hostHeaders: ["Nom d’hôte", "Description", "Type", "OS", "Adresse IP", "DNS primaire", "DNS secondaire", "MAC", "Emplacement"],
    dhcp: "Adresses non réservées (DHCP)",
    dhcpRows: ["Début de la plage", "Fin de la plage", "Adresses disponibles"],
    allHeaders: ["Nom d’hôte", "Description", "Type", "OS", "Adresse IP", "VLAN", "MAC", "Emplacement", "Contrôle"],
  },
  en: {
    overview: "VLAN",
    outside: "Out of any VLAN",
    all: "All addresses",
    plan: "IP addressing plan",
    exported: "Exported",
    overviewHeaders: [
      "VLAN",
      "Name",
      "Description",
      "Network address",
      "Range start",
      "Range end",
      "Gateway",
      "Broadcast",
      "Mask",
      "Available hosts",
    ],
    facts: {
      description: "Description",
      network: "Network address",
      mask: "Mask",
      range: "Range",
      gateway: "Gateway",
      broadcast: "Broadcast",
      hosts: "Available hosts",
      dns1: "Primary DNS",
      dns2: "Secondary DNS",
    },
    reserved: "Reserved addresses",
    hostHeaders: ["Host name", "Description", "Type", "OS", "IP address", "Primary DNS", "Secondary DNS", "MAC", "Location"],
    dhcp: "Unreserved addresses (DHCP)",
    dhcpRows: ["Range start", "Range end", "Available addresses"],
    allHeaders: ["Host name", "Description", "Type", "OS", "IP address", "VLAN", "MAC", "Location", "Check"],
  },
};

/** A worksheet written row by row: each row a list of [text, style] cells from column A. */
function worksheet(widths: number[], frozen?: number) {
  const rows: string[] = [];
  const add = (cells: [string, number][] = [], height = 20) => {
    const row = rows.length + 1;
    rows.push(
      `<row r="${row}" ht="${height}" customHeight="1">${cells.map(([value, style], i) => textCell(`${col(i)}${row}`, value, style)).join("")}</row>`,
    );
    return row;
  };
  const xml = (autoFilter?: string) =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0" showGridLines="0">${frozen ? `<pane ySplit="${frozen}" topLeftCell="A${frozen + 1}" activePane="bottomLeft" state="frozen"/>` : ""}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>${widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData>${rows.join("")}</sheetData>${autoFilter ? `<autoFilter ref="${autoFilter}"/>` : ""}</worksheet>`;
  return { add, xml, rows };
}

const HOST_WIDTHS = [30, 30, 20, 18, 20, 16, 16, 20, 34];

/** The lines of a VLAN (or out of any): one row each, under a header band. */
function hostRows(add: ReturnType<typeof worksheet>["add"], hosts: PlanHost[], headers: string[], sheet?: VlanSheet) {
  add(
    headers.map((header) => [header, HEADER]),
    24,
  );
  for (const { entry } of hosts) {
    const dns = hostDns(entry, sheet);
    add(
      [
        entry.hostname,
        entry.description,
        entry.type,
        entry.os ?? "",
        formatIpMask(entry.ip, entry.mask),
        dns.dns1,
        dns.dns2,
        entry.mac,
        entry.location,
      ].map((value): [string, number] => [value, TEXT]),
    );
  }
}

/**
 * The addressing plan as a workbook: the VLAN overview, one sheet per VLAN (heading, reserved
 * addresses, DHCP range), the lines out of any VLAN, then every line with its VLAN and checks.
 */
export function exportAddressingExcel(project: Project, language: Language = "fr") {
  const w = words[language];
  const plan = vlanPlan(project);
  const dateLocale = language === "fr" ? "fr-FR" : "en-GB";
  const meta = `${project.name} · ${w.exported} ${new Date().toLocaleDateString(dateLocale)}`;
  const sheets: { name: string; sheet: string }[] = [];

  const overview = worksheet([10, 24, 34, 20, 18, 18, 18, 18, 18, 16], 4);
  overview.add([[`${w.plan} · ${project.name}`, TITLE]], 30);
  overview.add([[meta, 0]]);
  overview.add();
  overview.add(
    w.overviewHeaders.map((header) => [header, HEADER]),
    24,
  );
  for (const { vlan, facts, gateway } of plan.sheets)
    overview.add(
      [
        String(vlan.number),
        vlan.name,
        vlan.description ?? "",
        vlan.network,
        facts?.first ?? "",
        facts?.last ?? "",
        gateway,
        facts?.broadcast ?? "",
        facts?.mask ?? "",
        facts ? String(facts.hosts) : "",
      ].map((value) => [value, TEXT]),
    );
  sheets.push({ name: w.overview, sheet: overview.xml(`A4:J${Math.max(4, plan.sheets.length + 4)}`) });

  for (const sheet of plan.sheets) {
    const { vlan, facts, dhcp } = sheet;
    const page = worksheet(HOST_WIDTHS);
    page.add([[[`VLAN ${vlan.number}`, vlan.name.trim()].filter(Boolean).join(" · "), TITLE]], 30);
    const fact = (label: string, value: string) =>
      page.add([
        [label, LABEL],
        [value, TEXT],
      ]);
    fact(w.facts.description, vlan.description ?? "");
    fact(w.facts.network, vlan.network);
    fact(w.facts.mask, facts?.mask ?? "");
    fact(w.facts.range, facts ? `${facts.first} – ${facts.last}` : "");
    fact(w.facts.gateway, sheet.gateway);
    fact(w.facts.broadcast, facts?.broadcast ?? "");
    fact(w.facts.hosts, facts ? String(facts.hosts) : "");
    if (vlan.ssid?.trim()) fact("SSID", vlan.ssid);
    fact(w.facts.dns1, vlan.dns1 ?? "");
    fact(w.facts.dns2, vlan.dns2 ?? "");
    page.add();
    page.add([[w.reserved, TITLE]], 26);
    hostRows(page.add, sheet.hosts, w.hostHeaders, sheet);
    page.add();
    page.add([[w.dhcp, TITLE]], 26);
    const [start, end, count] = w.dhcpRows;
    page.add([
      [start, LABEL],
      [dhcp?.start ?? "", TEXT],
    ]);
    page.add([
      [end, LABEL],
      [dhcp?.end ?? "", TEXT],
    ]);
    page.add([
      [count, LABEL],
      [dhcp?.count !== undefined ? String(dhcp.count) : "", TEXT],
    ]);
    sheets.push({ name: [`VLAN ${vlan.number}`, vlan.name.trim()].filter(Boolean).join(" "), sheet: page.xml() });
  }

  const outside = worksheet(HOST_WIDTHS, 3);
  outside.add([[w.outside, TITLE]], 30);
  outside.add();
  hostRows(outside.add, plan.outside, w.hostHeaders);
  sheets.push({ name: w.outside, sheet: outside.xml() });

  // Every line with its VLAN and checks.
  const all = worksheet([28, 30, 20, 18, 20, 10, 20, 34, 48], 4);
  all.add([[`${w.plan} · ${project.name}`, TITLE]], 30);
  all.add([[meta, 0]]);
  all.add();
  all.add(
    w.allHeaders.map((header) => [header, HEADER]),
    24,
  );
  for (const { entry, issues } of plan.all) {
    const check = issues
      .map((issue) =>
        issueParts(issue)
          .map((part, i) => (i ? part : t(part)))
          .filter(Boolean)
          .join(" "),
      )
      .join(" ; ");
    const values = [
      entry.hostname,
      entry.description,
      entry.type,
      entry.os ?? "",
      formatIpMask(entry.ip, entry.mask),
      entry.vlan !== undefined ? String(entry.vlan) : "",
      entry.mac,
      entry.location,
      check || "OK",
    ];
    all.add(values.map((value, i): [string, number] => [value, i === 8 && issues.length ? WARNING : TEXT]));
  }
  sheets.push({ name: w.all, sheet: all.xml(`A4:I${Math.max(4, plan.all.length + 4)}`) });

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="5"><font><sz val="11"/><name val="Aptos"/><color rgb="FF283B4F"/></font><font><b/><sz val="11"/><name val="Aptos"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="13"/><name val="Aptos"/><color rgb="FF20364C"/></font><font><b/><sz val="11"/><name val="Aptos"/><color rgb="FFB45309"/></font><font><b/><sz val="11"/><name val="Aptos"/><color rgb="FF20364C"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF256B82"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD8E0E6"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1"/><xf numFmtId="49" fontId="3" fillId="0" borderId="1" applyFont="1" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="49" fontId="4" fillId="0" borderId="1" applyFont="1" applyNumberFormat="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  download(xlsxWorkbook(sheets, styles), `${fileName(project.name)}-${language === "fr" ? "adressage" : "addressing"}.xlsx`);
}
