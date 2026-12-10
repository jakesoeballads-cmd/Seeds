"use client";

import Link from "next/link";
import { useState } from "react";
import {
  mdiContentSave,
  mdiDeleteOutline,
  mdiPackageVariantPlus,
  mdiPlaylistPlus,
  mdiPlus,
} from "@mdi/js";
import {
  PRODUCT_TEMPLATE,
  SHOP_UNITS,
  type ShopProduct,
  type ShopSupplier,
} from "@/lib/toko-hijau";
import { Msg, useBankAction } from "../bank/useBankAction";
import { Icon } from "../Icon";
import { useI18n } from "../I18nProvider";

type V = {
  name: string;
  unit: string;
  price: string;
  refill: boolean;
  local: boolean;
  supplier_id: string;
  min_stock: string;
  active: boolean;
};
const toRow = (v: V) => ({
  name: v.name.trim(),
  unit: v.unit,
  price: Math.max(0, Math.round(Number(v.price) || 0)),
  refill: v.refill,
  local: v.local,
  supplier_id: v.supplier_id || null,
  min_stock: Math.max(0, Number(v.min_stock) || 0),
  active: v.active,
});
const EMPTY: V = {
  name: "",
  unit: "pcs",
  price: "",
  refill: false,
  local: false,
  supplier_id: "",
  min_stock: "",
  active: true,
};

/** Kelola produk: harga jual, satuan, curah/isi ulang, produk lokal, pemasok, dan batas stok minimum. */
export function Products({
  userId,
  products,
  suppliers,
}: {
  userId: string;
  products: ShopProduct[];
  suppliers: ShopSupplier[];
}) {
  const { t } = useI18n();
  const { busy, msg, run } = useBankAction();
  const [v, setV] = useState<V>(EMPTY);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (
      await run(
        (sb) =>
          sb.from("shop_products").insert({ ...toRow(v), owner_id: userId }),
        t("th.prod.added"),
      )
    )
      setV({ ...EMPTY, unit: v.unit });
  }

  return (
    <div className="stack tight">
      <details className="card" open={products.length === 0}>
        <summary className="bank-summary">{t("th.prod.add")}</summary>
        <form className="grid-form" onSubmit={add}>
          <Fields v={v} setV={setV} suppliers={suppliers} />
          <div className="full">
            <button className="btn" disabled={busy}>
              <Icon path={mdiPlus} /> {t("th.prod.add")}
            </button>
          </div>
          <div className="full">
            <Msg msg={msg} />
          </div>
        </form>
      </details>
      {products.length === 0 ? (
        <div className="card empty stack tight">
          <p>{t("th.prod.empty")}</p>
          <div>
            <button
              type="button"
              className="btn aksen"
              disabled={busy}
              onClick={() =>
                run(
                  (sb) =>
                    sb
                      .from("shop_products")
                      .insert(
                        PRODUCT_TEMPLATE.map((x) => ({
                          ...x,
                          owner_id: userId,
                        })),
                      ),
                  t("th.prod.templateDone"),
                )
              }
            >
              <Icon path={mdiPlaylistPlus} /> {t("th.prod.template")}
            </button>
          </div>
          <p className="muted">{t("th.prod.templateHint")}</p>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table bank-table shop-products">
            <thead>
              <tr>
                <th>{t("th.prod.name")}</th>
                <th>{t("th.prod.unit")}</th>
                <th>{t("th.prod.price")}</th>
                <th>{t("th.prod.flags")}</th>
                <th>{t("th.prod.supplier")}</th>
                <th>{t("th.prod.min")}</th>
                <th className="num">{t("th.prod.stock")}</th>
                <th aria-label={t("bs.actions")} />
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <Row key={p.id} p={p} suppliers={suppliers} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Fields({
  v,
  setV,
  suppliers,
}: {
  v: V;
  setV: (v: V) => void;
  suppliers: ShopSupplier[];
}) {
  const { t } = useI18n();
  return (
    <>
      <label>
        {t("th.prod.name")}
        <input
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
          maxLength={80}
          required
          placeholder={t("th.prod.namePh")}
        />
      </label>
      <label>
        {t("th.prod.unit")}
        <select
          value={v.unit}
          onChange={(e) => setV({ ...v, unit: e.target.value })}
        >
          {SHOP_UNITS.map((u) => (
            <option key={u} value={u}>
              {t("th.unit." + u)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("th.prod.price")}
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={v.price}
          onChange={(e) => setV({ ...v, price: e.target.value })}
          required
        />
      </label>
      <label>
        {t("th.prod.min")}
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={0.01}
          value={v.min_stock}
          onChange={(e) => setV({ ...v, min_stock: e.target.value })}
          placeholder="0"
        />
      </label>
      <label>
        {t("th.prod.supplier")}
        <select
          value={v.supplier_id}
          onChange={(e) => setV({ ...v, supplier_id: e.target.value })}
        >
          <option value="">—</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="stack tight">
        <label className="check">
          <input
            type="checkbox"
            checked={v.refill}
            onChange={(e) => setV({ ...v, refill: e.target.checked })}
          />{" "}
          {t("th.prod.refill")}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={v.local}
            onChange={(e) => setV({ ...v, local: e.target.checked })}
          />{" "}
          {t("th.prod.local")}
        </label>
      </div>
    </>
  );
}

function Row({ p, suppliers }: { p: ShopProduct; suppliers: ShopSupplier[] }) {
  const { t, f } = useI18n();
  const { busy, msg, run } = useBankAction();
  const init: V = {
    name: p.name,
    unit: p.unit,
    price: String(p.price),
    refill: p.refill,
    local: p.local,
    supplier_id: p.supplier_id ?? "",
    min_stock: String(Number(p.min_stock)),
    active: p.active,
  };
  const [v, setV] = useState<V>(init);
  const dirty = JSON.stringify(toRow(v)) !== JSON.stringify(toRow(init));
  const stock = Number(p.stock);
  return (
    <>
      <tr className={p.active ? "" : "inactive"}>
        <td>
          <input
            aria-label={t("th.prod.name")}
            value={v.name}
            maxLength={80}
            onChange={(e) => setV({ ...v, name: e.target.value })}
          />
        </td>
        <td>
          <select
            aria-label={t("th.prod.unit")}
            value={v.unit}
            onChange={(e) => setV({ ...v, unit: e.target.value })}
          >
            {SHOP_UNITS.map((u) => (
              <option key={u} value={u}>
                {t("th.unit." + u)}
              </option>
            ))}
          </select>
        </td>
        <td>
          <input
            aria-label={t("th.prod.price")}
            type="number"
            inputMode="numeric"
            min={0}
            value={v.price}
            onChange={(e) => setV({ ...v, price: e.target.value })}
          />
        </td>
        <td>
          <div className="shop-flags">
            <label className="check">
              <input
                type="checkbox"
                checked={v.refill}
                onChange={(e) => setV({ ...v, refill: e.target.checked })}
              />{" "}
              {t("th.prod.refillShort")}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={v.local}
                onChange={(e) => setV({ ...v, local: e.target.checked })}
              />{" "}
              {t("th.prod.localShort")}
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={v.active}
                onChange={(e) => setV({ ...v, active: e.target.checked })}
              />{" "}
              {t("th.prod.active")}
            </label>
          </div>
        </td>
        <td>
          <select
            aria-label={t("th.prod.supplier")}
            value={v.supplier_id}
            onChange={(e) => setV({ ...v, supplier_id: e.target.value })}
          >
            <option value="">—</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </td>
        <td>
          <input
            aria-label={t("th.prod.min")}
            type="number"
            inputMode="decimal"
            min={0}
            step={0.01}
            value={v.min_stock}
            onChange={(e) => setV({ ...v, min_stock: e.target.value })}
          />
        </td>
        <td className={`num ${stock <= Number(p.min_stock) ? "minus" : ""}`}>
          <strong>{f.num(stock, { maximumFractionDigits: 2 })}</strong>{" "}
          {t("th.unit." + p.unit)}
          <br />
          <Link
            className="small-print"
            href={`/toko-hijau/stok?produk=${p.id}`}
          >
            <Icon path={mdiPackageVariantPlus} /> {t("th.stock.add")}
          </Link>
        </td>
        <td className="row nowrap">
          <button
            type="button"
            className="btn small"
            disabled={busy || !dirty || !v.name.trim()}
            onClick={() =>
              run(
                (sb) =>
                  sb.from("shop_products").update(toRow(v)).eq("id", p.id),
                t("bs.saved"),
              )
            }
          >
            <Icon path={mdiContentSave} /> {t("bs.save")}
          </button>
          <button
            type="button"
            className="btn small ghost"
            title={t("bs.delete")}
            aria-label={t("bs.delete")}
            disabled={busy}
            onClick={() =>
              run((sb) => sb.from("shop_products").delete().eq("id", p.id))
            }
          >
            <Icon path={mdiDeleteOutline} />
          </button>
        </td>
      </tr>
      {msg && !msg.ok && (
        <tr>
          <td colSpan={8}>
            <Msg msg={msg} />
          </td>
        </tr>
      )}
    </>
  );
}
