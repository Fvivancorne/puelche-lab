import { describe, expect, it } from "vitest";
import {
  buildWhatsAppLink,
  ContactBriefSchema,
  ContactResponseSchema,
} from "../../src/contracts";
import { cn } from "../../src/lib/utils";

const baseInput = {
  name: "Ana Pérez",
  phone: "+56912345",
};

describe("ContactBriefSchema", () => {
  it("applies defaults for minimal valid input", () => {
    const parsed = ContactBriefSchema.parse(baseInput);
    expect(parsed).toEqual({
      name: "Ana Pérez",
      company: "",
      phone: "+56912345",
      services: [],
      budget: "$1.5M — $3.0M CLP",
      region: "Puerto Varas & Cuenca Llanquihue",
      projectScale: "Propuesta a la medida según alcance",
      message: "",
      website_url: "",
    });
  });

  it("enforces name length boundaries (2..100)", () => {
    const tooShort = ContactBriefSchema.safeParse({ ...baseInput, name: "A" });
    expect(tooShort.success).toBe(false);
    if (!tooShort.success) {
      expect(tooShort.error.issues[0]?.message).toBe(
        "El nombre debe tener al menos 2 caracteres",
      );
    }

    expect(
      ContactBriefSchema.safeParse({ ...baseInput, name: "An" }).success,
    ).toBe(true);
    expect(
      ContactBriefSchema.safeParse({ ...baseInput, name: "a".repeat(100) })
        .success,
    ).toBe(true);
    expect(
      ContactBriefSchema.safeParse({ ...baseInput, name: "a".repeat(101) })
        .success,
    ).toBe(false);
  });

  it("validates email, phone, company, message, and honeypot boundaries", () => {
    const badEmail = ContactBriefSchema.safeParse({
      ...baseInput,
      email: "invalid-email",
    });
    expect(badEmail.success).toBe(false);
    if (!badEmail.success) {
      expect(badEmail.error.issues[0]?.message).toBe("Email inválido");
    }

    expect(
      ContactBriefSchema.safeParse({ ...baseInput, email: "" }).success,
    ).toBe(true);
    expect(
      ContactBriefSchema.safeParse({ ...baseInput, email: "ana@puelchelab.cl" })
        .success,
    ).toBe(true);

    const shortPhone = ContactBriefSchema.safeParse({
      ...baseInput,
      phone: "1234567",
    });
    expect(shortPhone.success).toBe(false);
    if (!shortPhone.success) {
      expect(shortPhone.error.issues[0]?.message).toBe(
        "Teléfono debe tener al menos 8 caracteres",
      );
    }

    expect(
      ContactBriefSchema.safeParse({ ...baseInput, phone: "1".repeat(25) })
        .success,
    ).toBe(true);
    expect(
      ContactBriefSchema.safeParse({ ...baseInput, phone: "1".repeat(26) })
        .success,
    ).toBe(false);

    expect(
      ContactBriefSchema.safeParse({ ...baseInput, company: "c".repeat(100) })
        .success,
    ).toBe(true);
    expect(
      ContactBriefSchema.safeParse({ ...baseInput, company: "c".repeat(101) })
        .success,
    ).toBe(false);

    expect(
      ContactBriefSchema.safeParse({ ...baseInput, message: "m".repeat(2000) })
        .success,
    ).toBe(true);
    expect(
      ContactBriefSchema.safeParse({ ...baseInput, message: "m".repeat(2001) })
        .success,
    ).toBe(false);

    expect(
      ContactBriefSchema.safeParse({
        ...baseInput,
        website_url: "h".repeat(100),
      }).success,
    ).toBe(true);
    expect(
      ContactBriefSchema.safeParse({
        ...baseInput,
        website_url: "h".repeat(101),
      }).success,
    ).toBe(false);
  });
});

describe("ContactResponseSchema", () => {
  it("accepts non-negative executionTimeMs and valid URLs only", () => {
    expect(
      ContactResponseSchema.safeParse({
        success: true,
        message: "OK",
        whatsAppLink: "https://wa.me/56966177500?text=Hola",
        executionTimeMs: 0,
      }).success,
    ).toBe(true);

    expect(
      ContactResponseSchema.safeParse({
        success: true,
        message: "OK",
        whatsAppLink: "not-a-url",
        executionTimeMs: 1,
      }).success,
    ).toBe(false);

    expect(
      ContactResponseSchema.safeParse({
        success: true,
        message: "OK",
        whatsAppLink: "https://wa.me/56966177500",
        executionTimeMs: -1,
      }).success,
    ).toBe(false);
  });
});

describe("buildWhatsAppLink", () => {
  it("renders fallback labels when optional fields are empty", () => {
    const parsed = ContactBriefSchema.parse(baseInput);
    const link = buildWhatsAppLink({ ...parsed, projectScale: "" });
    expect(link.startsWith("https://wa.me/56966177500?text=")).toBe(true);
    const decoded = decodeURIComponent(
      link.replace("https://wa.me/56966177500?text=", ""),
    );
    expect(decoded).toBe(
      [
        "Hola Puelche Lab,",
        "",
        "Mi nombre es Ana Pérez.",
        "Ubicación: Puerto Varas & Cuenca Llanquihue",
        "Servicios de interés: Servicios generales",
        "Presupuesto estimado: $1.5M — $3.0M CLP",
        "Modalidad: Propuesta a la medida",
        "",
        "Detalles del proyecto:",
        "Me gustaría coordinar una reunión para evaluar nuestra iniciativa.",
        "",
        "Contacto: +56912345",
      ].join("\n"),
    );
  });

  it("renders company, services list, scale, message, and email when provided", () => {
    const parsed = ContactBriefSchema.parse({
      ...baseInput,
      company: "Arrebol",
      email: "ana@arrebol.cl",
      services: ["Branding", "Desarrollo Web"],
      projectScale: "Sprint 4 semanas",
      message: "Necesitamos sitio nuevo",
    });
    const link = buildWhatsAppLink(parsed);
    const decoded = decodeURIComponent(
      link.replace("https://wa.me/56966177500?text=", ""),
    );
    expect(decoded).toContain("Mi nombre es Ana Pérez de la empresa Arrebol.");
    expect(decoded).toContain("Servicios de interés: Branding, Desarrollo Web");
    expect(decoded).toContain("Modalidad: Sprint 4 semanas");
    expect(decoded).toContain("Necesitamos sitio nuevo");
    expect(decoded).toContain("Contacto: +56912345 | ana@arrebol.cl");
  });
});

describe("cn utility", () => {
  it("merges and deduplicates Tailwind classes", () => {
    expect(cn("px-2 py-1", "px-4", false && "hidden", undefined, "font-bold")).toBe(
      "py-1 px-4 font-bold",
    );
  });
});
