"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  type FulfillmentMode,
  nextStatuses,
  ORDER_STATUS_LABEL,
  type OrderStatus,
} from "@/lib/order-status";
import type { Result } from "@/lib/result";

type ChangeStatus = (
  orderId: string,
  next: string,
  options?: { restock?: boolean },
) => Promise<Result<unknown>>;

const ADVANCE_LABEL: Partial<Record<OrderStatus, string>> = {
  preparing: "Empezar a preparar",
  ready: "Marcar listo para retirar",
  out_for_delivery: "Marcar en camino",
  delivered: "Marcar entregado",
};

/** Buttons for the statuses this order may move to next — nothing else is offered. */
export function OrderStatusControls({
  orderId,
  status,
  mode,
  paymentMethod,
  hasCommittedStock,
  changeStatus,
  markCashPaid,
}: {
  orderId: string;
  status: OrderStatus;
  mode: FulfillmentMode;
  paymentMethod: "mercadopago" | "cash";
  hasCommittedStock: boolean;
  changeStatus: ChangeStatus;
  markCashPaid: (orderId: string) => Promise<Result<unknown>>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [restock, setRestock] = useState(true);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [pending, startTransition] = useTransition();

  // "Pagado" is not a button here: cash is confirmed with "Marcar pagado", online by Mercado Pago.
  const options = nextStatuses(status, mode).filter(
    (next) => !(status === "pending_payment" && next === "paid"),
  );
  const advance = options.filter((next) => next !== "cancelled");
  const canCancel = options.includes("cancelled");

  const run = (next: OrderStatus, opts?: { restock?: boolean }) => {
    setError(null);
    startTransition(async () => {
      const result = await changeStatus(orderId, next, opts);
      if (!result.ok) setError(result.error.message);
      setConfirmingCancel(false);
    });
  };

  const markPaid = () => {
    setError(null);
    startTransition(async () => {
      const result = await markCashPaid(orderId);
      if (!result.ok) setError(result.error.message);
    });
  };

  if (options.length === 0) {
    return <p className="text-fg-muted">Este pedido ya está cerrado: no admite más cambios.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {status === "pending_payment" && paymentMethod === "mercadopago" ? (
        <p className="text-sm text-fg-muted">
          Esperando el pago en Mercado Pago. Se confirma solo cuando se acredita.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {status === "pending_payment" && paymentMethod === "cash" ? (
          <Button disabled={pending} onClick={markPaid}>
            Marcar pagado
          </Button>
        ) : null}
        {advance.map((next) => (
          <Button key={next} disabled={pending} onClick={() => run(next)}>
            {ADVANCE_LABEL[next] ?? ORDER_STATUS_LABEL[next]}
          </Button>
        ))}
        {canCancel && !confirmingCancel ? (
          <Button variant="outline" disabled={pending} onClick={() => setConfirmingCancel(true)}>
            Cancelar pedido
          </Button>
        ) : null}
      </div>

      {confirmingCancel ? (
        <div className="flex flex-col gap-3 rounded-lg border border-destructive p-4">
          <p className="font-semibold">¿Cancelar este pedido?</p>
          {hasCommittedStock ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={restock}
                onChange={(event) => setRestock(event.target.checked)}
                className="mt-1"
              />
              <span>
                Devolver las unidades al stock. Ya se habían descontado cuando se hizo el pedido.
              </span>
            </label>
          ) : null}
          <div className="flex gap-2">
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run("cancelled", { restock: hasCommittedStock && restock })}
            >
              Sí, cancelar
            </Button>
            <Button variant="ghost" onClick={() => setConfirmingCancel(false)}>
              No, volver
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
