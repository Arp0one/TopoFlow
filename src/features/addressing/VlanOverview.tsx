import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { t } from "../../i18n";
import type { Project } from "../../domain/model";
import type { VlanSheet } from "../../domain/vlanPlan";
import { parseVlanNetwork, parseVlanNumber, removeVlan, setVlan } from "../../domain/vlans";
import { Cell } from "./Cell";
import { acceptIp } from "./fields";

/**
 * The overview of the addressing plan: one row per VLAN (those found on devices and those added
 * here) with its name, description, network and what follows from it (host range, broadcast,
 * mask, hosts), and its gateway. Its name and network show in the diagram legend; a VLAN no
 * device uses can be removed. Its number opens its page.
 */
export function VlanOverview({
  sheets,
  commit,
  readOnly,
  onOpen,
}: {
  sheets: VlanSheet[];
  commit: (update: (p: Project) => Project) => void;
  readOnly: boolean;
  onOpen: (number: number) => void;
}) {
  const rows = sheets.map((sheet) => sheet.vlan);
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const typed = parseVlanNumber(number);
  const taken = typed !== undefined && rows.some((row) => row.number === typed);
  // The number alone is enough: the name can come later (imported VLANs often have none).
  const add = () => {
    if (typed === undefined || taken) return;
    commit((p) => setVlan(p, typed, { name: name.trim() }));
    setNumber("");
    setName("");
  };
  return (
    <section className="addressing-sheet" aria-label={t("Réseaux VLAN")}>
      <div className="addressing-tools vlan-tools">
        <div>
          <h2>{t("Vue d’ensemble des VLAN")}</h2>
          <p>{t("Plage, diffusion, masque et hôtes se calculent à partir de l’adresse réseau.")}</p>
        </div>
        {!readOnly && (
          <form
            className="vlan-add"
            onSubmit={(event) => {
              event.preventDefault();
              add();
            }}
          >
            <input
              className="addressing-input"
              aria-label={t("Numéro de VLAN (1 à 4094)")}
              aria-invalid={(number.trim() !== "" && (typed === undefined || taken)) || undefined}
              placeholder={t("N° de VLAN")}
              inputMode="numeric"
              maxLength={9}
              value={number}
              onChange={(event) => setNumber(event.target.value)}
            />
            <input
              className="addressing-input"
              aria-label={t("Nom du VLAN")}
              placeholder={t("Nom (facultatif)")}
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <button type="submit" className="secondary" disabled={typed === undefined || taken}>
              <Plus size={15} aria-hidden="true" />
              {t("Ajouter un VLAN")}
            </button>
            {taken && <span className="ip-mask-error">{t("Ce VLAN est déjà dans la liste.")}</span>}
            {number.trim() !== "" && typed === undefined && <span className="ip-mask-error">{t("Un numéro de VLAN va de 1 à 4094.")}</span>}
          </form>
        )}
      </div>
      <div className="addressing-table-scroll">
        <table className="addressing-table vlan-table">
          <thead>
            <tr>
              <th>VLAN</th>
              <th>{t("Nom")}</th>
              <th>Description</th>
              <th>{t("Adresse réseau")}</th>
              <th>{t("Début de plage")}</th>
              <th>{t("Fin de plage")}</th>
              <th>{t("Passerelle")}</th>
              <th>{t("Diffusion")}</th>
              <th>{t("Masque")}</th>
              <th>{t("Hôtes")}</th>
              <th>{t("Adresses")}</th>
              <th aria-label={t("Actions")} />
            </tr>
          </thead>
          <tbody>
            {sheets.map(({ vlan: row, facts, gateway, hosts }) => (
              <tr key={row.number}>
                <td className="vlan-number">
                  <button type="button" className="vlan-open" title={t("Ouvrir la page du VLAN")} onClick={() => onOpen(row.number)}>
                    {row.number}
                  </button>
                </td>
                <td>
                  <Cell
                    value={row.name}
                    label={`${t("Nom")} · VLAN ${row.number}`}
                    placeholder={t("Sans nom")}
                    className="is-text"
                    maxLength={40}
                    disabled={readOnly}
                    onCommit={(value) => commit((p) => setVlan(p, row.number, { name: value }))}
                  />
                </td>
                <td>
                  <Cell
                    value={row.description ?? ""}
                    label={`Description · VLAN ${row.number}`}
                    className="is-text"
                    maxLength={200}
                    disabled={readOnly}
                    onCommit={(value) => commit((p) => setVlan(p, row.number, { description: value || undefined }))}
                  />
                </td>
                <td>
                  <Cell
                    value={row.network}
                    label={`${t("Adresse réseau")} · VLAN ${row.number}`}
                    className="is-address"
                    maxLength={18}
                    disabled={readOnly}
                    accept={parseVlanNetwork}
                    onCommit={(value) => commit((p) => setVlan(p, row.number, { network: value }))}
                  />
                </td>
                <td className="vlan-computed">{facts?.first || "—"}</td>
                <td className="vlan-computed">{facts?.last || "—"}</td>
                <td>
                  <Cell
                    value={gateway}
                    label={`${t("Passerelle")} · VLAN ${row.number}`}
                    className="is-address"
                    maxLength={15}
                    disabled={readOnly}
                    accept={acceptIp}
                    onCommit={(value) => commit((p) => setVlan(p, row.number, { gateway: value || undefined }))}
                  />
                </td>
                <td className="vlan-computed">{facts?.broadcast || "—"}</td>
                <td className="vlan-computed">{facts?.mask || "—"}</td>
                <td className="vlan-computed">{facts ? facts.hosts.toLocaleString() : "—"}</td>
                <td className="addressing-site">{hosts.length || "—"}</td>
                <td className="vlan-actions">
                  {/* Its lines stay in the plan, out of any VLAN or in the VLAN holding their address. */}
                  {!readOnly && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`${t("Retirer de la liste")} : VLAN ${row.number}`}
                      title={t("Retirer de la liste")}
                      onClick={() => commit((p) => removeVlan(p, row.number))}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={12} className="addressing-empty">
                  {t("Aucun VLAN : ajoutez-les ici, ou importez-les depuis la topologie.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
