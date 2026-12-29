import { z } from "zod";

/** DDDs válidos no Brasil (lista oficial ANATEL, resumida por faixas reais). */
const VALID_DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34,
  35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62,
  63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85,
  86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
}

export function isValidBrazilianPhone(raw: string): boolean {
  const digits = normalizePhone(raw);
  if (digits.length !== 10 && digits.length !== 11) return false;
  const ddd = Number(digits.slice(0, 2));
  if (!VALID_DDDS.has(ddd)) return false;
  const subscriber = digits.slice(2);
  if (/^(\d)\1+$/.test(subscriber)) return false; // 999999999 etc.
  if (digits.length === 11) return subscriber.startsWith("9"); // celular
  return /^[2-5]/.test(subscriber); // fixo
}

export function formatPhone(raw: string): string {
  const d = normalizePhone(raw).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const phoneSchema = z
  .string()
  .trim()
  .refine(isValidBrazilianPhone, "Informe um telefone brasileiro válido com DDD.")
  .transform((v) => `+55${normalizePhone(v)}`);

/**
 * Senha rígida: 12+ caracteres, maiúscula, minúscula, número e símbolo.
 * A senha em si NUNCA é armazenada por nós — quem guarda o hash é o
 * Supabase Auth. Isto aqui é só a política de entrada.
 */
export const passwordSchema = z
  .string()
  .min(12, "A senha precisa de pelo menos 12 caracteres.")
  .max(72, "A senha pode ter no máximo 72 caracteres.")
  .regex(/[a-z]/, "Inclua uma letra minúscula.")
  .regex(/[A-Z]/, "Inclua uma letra maiúscula.")
  .regex(/\d/, "Inclua um número.")
  .regex(/[^A-Za-z0-9]/, "Inclua um símbolo, como ! @ # $.");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email("Informe um e-mail válido, como voce@gmail.com.");

export const credentialsSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe sua senha.").max(72),
});

export const signUpSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(5, "Informe seu nome completo.")
      .max(120)
      .refine((v) => v.split(/\s+/).length >= 2, "Informe nome e sobrenome."),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      message: "É preciso aceitar os termos para criar a conta.",
    }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "As senhas não conferem.",
    path: ["confirmPassword"],
  });

export const totpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "O código tem 6 números.");

const GENERIC_PATTERNS = [
  /^(rua|avenida|av\.?|travessa|estrada|rodovia)\s+(principal|central|nova|velha|a|b|c|1|2|3)$/i,
  /^(teste|testando|asdf|qwerty|xxx+|n\/a|nao sei|não sei|sem rua|centro)$/i,
  /(.)\1{4,}/,
];

export function isGenericText(value: string): boolean {
  const v = value.trim();
  if (v.length < 3) return true;
  return GENERIC_PATTERNS.some((p) => p.test(v));
}

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(5, "Informe seu nome completo.")
    .max(120)
    .refine((v) => v.split(/\s+/).length >= 2, "Informe nome e sobrenome."),
  phone: phoneSchema,
  neighborhoodId: z.string().uuid("Escolha o bairro na lista oficial.").nullable(),
  neighborhoodName: z.string().trim().min(2).max(120),
  streetId: z.string().uuid("Escolha a rua na lista oficial.").nullable(),
  streetName: z.string().trim().min(3).max(160),
  streetNumber: z
    .string()
    .trim()
    .regex(/^(\d{1,6}[A-Za-z]?|S\/N)$/i, "Número inválido. Use S/N se não houver número."),
  complement: z.string().trim().max(80).optional().default(""),
  reference: z.string().trim().max(120).optional().default(""),
  // true quando o endereço não está no catálogo: vai para revisão humana,
  // nunca entra como endereço válido automaticamente.
  outsideCatalog: z.boolean().default(false),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export function validateProfileAddress(input: ProfileInput): string | null {
  if (!input.outsideCatalog && (!input.neighborhoodId || !input.streetId)) {
    return "Escolha bairro e rua na lista oficial de Guajará-Mirim.";
  }
  if (input.outsideCatalog) {
    if (isGenericText(input.neighborhoodName) || isGenericText(input.streetName)) {
      return "Descreva o bairro e a rua de verdade para a revisão. Texto genérico é barrado.";
    }
    if (input.reference.trim().length < 10) {
      return "Para endereço fora do catálogo, um ponto de referência detalhado é obrigatório.";
    }
  }
  return null;
}
