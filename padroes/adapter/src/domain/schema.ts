import { z } from "zod";

export const RehResponseSchema = z.object({
  corredor_reh: z.string(),
  altitude_autorizada_ft: z.number().int().min(0),
  pontos_notificacao: z.array(z.string()).default([]),
  restricoes_meteorologicas: z.string().default(""),
  nivel_confianca: z.number().min(0).max(1),
  requires_handoff: z.boolean().default(false),
  resposta_usuario: z.string().min(1),
  map_lat: z.number().nullable().optional(),
  map_lon: z.number().nullable().optional(),
  map_label: z.string().optional().default(""),
  map_pins: z.array(z.record(z.unknown())).optional().default([]),
});

export type RehResponse = z.infer<typeof RehResponseSchema>;

const REH_RESPONSE_DEFAULTS: RehResponse = {
  corredor_reh: "INDETERMINADO",
  altitude_autorizada_ft: 0,
  pontos_notificacao: [],
  restricoes_meteorologicas: "",
  nivel_confianca: 0,
  requires_handoff: false,
  resposta_usuario: "",
  map_label: "",
  map_pins: [],
};

/** Monta resposta REH válida para o TypeScript e para o validador Zod. */
export function createRehResponse(
  partial: Partial<RehResponse> & Pick<RehResponse, "resposta_usuario">,
): RehResponse {
  return RehResponseSchema.parse({ ...REH_RESPONSE_DEFAULTS, ...partial });
}

export function parseRehResponse(data: unknown): RehResponse | null {
  const result = RehResponseSchema.safeParse(data);
  return result.success ? result.data : null;
}