"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";
import { type CheckoutInput, checkoutInputSchema } from "@/lib/schemas/checkout";
import { zodResolver } from "@/lib/zod-resolver";

type PlaceOrderAction = (
  input: CheckoutInput,
) => Promise<Result<{ redirectUrl: string; orderId: string; publicToken: string }>>;

type FormValues = {
  customerName: string;
  phone: string;
  email: string;
  fulfillmentMode: "pickup" | "local_delivery";
  deliveryAddress: string;
  paymentMethod: "mercadopago" | "cash";
  notes: string;
};

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Choice({
  name,
  value,
  title,
  hint,
  register,
}: {
  name: "fulfillmentMode" | "paymentMethod";
  value: string;
  title: string;
  hint: string;
  register: ReturnType<typeof useForm<FormValues>>["register"];
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-input bg-card p-4 transition-colors has-checked:bg-inverse has-checked:text-on-inverse">
      <input type="radio" value={value} className="mt-1" {...register(name)} />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-fg-muted">{hint}</span>
      </span>
    </label>
  );
}

export function CheckoutForm({
  placeOrder,
  whatsappHref,
  disabled,
}: {
  placeOrder: PlaceOrderAction;
  whatsappHref: string;
  disabled: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof checkoutInputSchema>>({
    resolver: zodResolver<FormValues, z.output<typeof checkoutInputSchema>>(checkoutInputSchema),
    defaultValues: {
      customerName: "",
      phone: "",
      email: "",
      fulfillmentMode: "pickup",
      deliveryAddress: "",
      paymentMethod: "mercadopago",
      notes: "",
    },
  });
  const delivery = watch("fulfillmentMode") === "local_delivery";
  const paymentMethod = watch("paymentMethod");

  const submit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      let result: Awaited<ReturnType<PlaceOrderAction>>;
      try {
        result = await placeOrder(values);
      } catch {
        setServerError("No pudimos procesar tu pedido. Revisá tu conexión y probá de nuevo.");
        return;
      }
      if (!result.ok) {
        setServerError(result.error.message);
        if (result.error.code === "payment_provider_unavailable") {
          // Keep the form filled in and put the cash option one tap away.
          setValue("paymentMethod", "cash");
        }
        return;
      }
      window.location.assign(result.data.redirectUrl);
    });
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-8" noValidate>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-xl font-semibold">Tus datos</legend>
        <Field
          label="Nombre y apellido"
          htmlFor="customerName"
          error={errors.customerName?.message}
        >
          <Input id="customerName" autoComplete="name" {...register("customerName")} />
        </Field>
        <Field label="Teléfono (WhatsApp)" htmlFor="phone" error={errors.phone?.message}>
          <Input id="phone" type="tel" autoComplete="tel" {...register("phone")} />
        </Field>
        <Field label="Email (opcional)" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register("email")} />
        </Field>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-xl font-semibold">¿Cómo lo recibís?</legend>
        <Choice
          name="fulfillmentMode"
          value="pickup"
          title="Retiro en el local"
          hint="Te avisamos por WhatsApp cuando esté listo."
          register={register}
        />
        <Choice
          name="fulfillmentMode"
          value="local_delivery"
          title="Entrega en Castelar y Zona Oeste"
          hint="Coordinamos el horario por WhatsApp."
          register={register}
        />
        {delivery ? (
          <Field
            label="Dirección de entrega"
            htmlFor="deliveryAddress"
            error={errors.deliveryAddress?.message}
          >
            <Input
              id="deliveryAddress"
              autoComplete="street-address"
              {...register("deliveryAddress")}
            />
          </Field>
        ) : null}
        {errors.fulfillmentMode ? (
          <p role="alert" className="text-sm text-destructive">
            {errors.fulfillmentMode.message}
          </p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-xl font-semibold">¿Cómo pagás?</legend>
        <Choice
          name="paymentMethod"
          value="mercadopago"
          title="Mercado Pago"
          hint="Tarjeta, dinero en cuenta u otros medios. Pagás en la web de Mercado Pago."
          register={register}
        />
        <Choice
          name="paymentMethod"
          value="cash"
          title="Efectivo"
          hint="Pagás al retirar o al recibir. Precio de lista."
          register={register}
        />
        <p className="text-sm text-fg-muted">
          ¿Querés consultar por descuentos pagando en efectivo?{" "}
          <a className="underline" href={whatsappHref} target="_blank" rel="noopener noreferrer">
            Escribinos por WhatsApp
          </a>
          .
        </p>
      </fieldset>

      <Field label="Aclaraciones (opcional)" htmlFor="notes" error={errors.notes?.message}>
        <textarea
          id="notes"
          rows={3}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          {...register("notes")}
        />
      </Field>

      {serverError ? (
        <div
          role="alert"
          className="rounded-input bg-destructive/10 p-4 font-semibold text-destructive"
        >
          <p>{serverError}</p>
        </div>
      ) : null}

      <Button type="submit" size="lg" disabled={pending || disabled}>
        {pending
          ? "Procesando…"
          : paymentMethod === "mercadopago"
            ? "Pagar con Mercado Pago"
            : "Confirmar pedido"}
      </Button>
    </form>
  );
}
