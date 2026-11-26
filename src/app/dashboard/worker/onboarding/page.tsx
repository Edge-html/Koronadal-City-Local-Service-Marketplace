"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  FileText,
  FileUp,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import {
  Badge,
  Card,
  Notice,
} from "@/components/ui";
import { BARANGAYS, SERVICE_POINTS, SKILLS_BY_CATEGORY } from "@/lib/constants";
import { DOC_TYPES, type DocType, type Resume } from "@/lib/types";
import {
  createWorkerOffersBulk,
  createWorkerProfile,
  getWorkerByUid,
  saveResume,
} from "@/lib/data";
import { uploadCredential } from "@/lib/credentials";
import { formatPeso } from "@/lib/commission";
import {
  describeConfidence,
  extractPdfText,
  parseResumeText,
  suggestCategory,
  type ParsedResume,
} from "@/lib/resume";
import { useAuth } from "@/context/AuthContext";
import { cx } from "@/lib/utils";
import { useServiceCategories } from "@/hooks/useServiceCategories";

const STEPS = [
  { n: 1, name: "Services, jobs & resume" },
  { n: 2, name: "Document upload" },
  { n: 3, name: "Review & submit" },
];

type OnboardingJobDraft = {
  id: string;
  title: string;
  categoryId: string;
  price: string;
  barangay: string;
  description: string;
};

export default function WorkerOnboardingPage() {
  const { user, profile, role, becomeWorker, loading: authLoading } =
    useAuth();
  const router = useRouter();
  const categories = useServiceCategories();

  const [step, setStep] = useState(1);
  const [existing, setExisting] = useState<boolean | null>(null);

  // [step 1 — identity, services, bulk jobs, and resume]
  const [categoryId, setCategoryId] = useState("");
  const [extraServiceIds, setExtraServiceIds] = useState<string[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState("");
  const [draftJobs, setDraftJobs] = useState<OnboardingJobDraft[]>([]);

  const [barangay, setBarangay] = useState("");
  const [years, setYears] = useState("");
  const [serviceRate, setServiceRate] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);
  const [specialtyDescription, setSpecialtyDescription] = useState("");
  const [publicInfoAcknowledged, setPublicInfoAcknowledged] = useState(false);

  // [step 1 — optional resume upload]
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeUrl, setResumeUrl] = useState("");
  const [resumeParsed, setResumeParsed] = useState<ParsedResume | null>(null);
  const [resumeReading, setResumeReading] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [resumeName, setResumeName] = useState("");
  const [resumeYears, setResumeYears] = useState("");

  // [step 2 — private verification documents]
  const [docs, setDocs] = useState<Record<string, { fileName: string; file: File }[]>>({});

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading || !user) return;
    getWorkerByUid(user.uid).then((w) => {
      if (w) {
        setExisting(true);
        router.replace("/dashboard/worker");
      }
    });
  }, [authLoading, user, router]);

  useEffect(() => {
    const stored = profile?.phone;
    if (typeof stored === "string" && stored) setPhone(stored);
  }, [profile]);

  const allServiceIds = useMemo(
    () => [...new Set([categoryId, ...extraServiceIds].filter(Boolean))],
    [categoryId, extraServiceIds],
  );

  const availableSkills = useMemo(() => {
    const list = allServiceIds.flatMap((id) => SKILLS_BY_CATEGORY[id] ?? []);
    return [...new Set([...list, ...selectedSkills])];
  }, [allServiceIds, selectedSkills]);

  const nonEmptyJobs = useMemo(
    () => draftJobs.filter((job) => job.title.trim().length > 0 || job.description.trim().length > 0),
    [draftJobs],
  );

  const jobsValid = nonEmptyJobs.every((job) => {
    const rate = Number(job.price || serviceRate) || 0;
    const descLen = job.description.trim().length;
    return job.title.trim().length >= 3
      && (job.categoryId || categoryId) !== ""
      && rate > 0
      && (descLen === 0 || descLen >= 10)
      && descLen <= 2000;
  });

  const step1Valid =
    categoryId !== ""
    && barangay !== ""
    && years !== ""
    && Number(years) >= 0
    && Number(serviceRate) > 0
    && /^(09\d{9}|\+639\d{9})$/.test(phone.trim().replace(/[\s-]/g, ""))
    && bio.trim().length >= 20
    && specialtyDescription.trim().length >= 2
    && jobsValid
    && publicInfoAcknowledged;

  const mandatoryDocs: DocType[] = [
    "government_id",
    "barangay_clearance",
  ];
  const step2Valid = mandatoryDocs.every((type) => docs[type]?.length);

  function addDraftJob(prefillTitle = "", prefillCategory = "") {
    if (draftJobs.length >= 50) return;
    setDraftJobs((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        title: prefillTitle,
        categoryId: prefillCategory || categoryId || categories[0]?.id || "",
        price: serviceRate || "",
        barangay: barangay || BARANGAYS[0],
        description: "",
      },
    ]);
  }

  function updateDraftJob(id: string, patch: Partial<OnboardingJobDraft>) {
    setDraftJobs((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function removeDraftJob(id: string) {
    setDraftJobs((current) => current.filter((item) => item.id !== id));
  }

  function addCustomSkill() {
    const trimmed = customSkill.trim();
    if (trimmed.length < 2 || selectedSkills.length >= 20) return;
    if (!selectedSkills.includes(trimmed)) {
      setSelectedSkills((current) => [...current, trimmed].slice(0, 20));
    }
    setCustomSkill("");
  }

  async function onPickResume(file: File) {
    setResumeError("");
    setResumeFile(file);
    setResumeUrl(URL.createObjectURL(file));
    setResumeParsed(null);

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setResumeName(user?.displayName || "");
      setResumeYears(years || "");
      return;
    }

    setResumeReading(true);
    try {
      const text = await extractPdfText(file);
      const parsed = parseResumeText(text);
      setResumeParsed(parsed);
      setResumeName(parsed.fullName || user?.displayName || "");
      if (parsed.yearsExperience) {
        setResumeYears(String(parsed.yearsExperience));
        if (!years) setYears(String(parsed.yearsExperience));
      }
      const suggested = suggestCategory(parsed.skills);
      if (suggested && !categoryId) setCategoryId(suggested);
      if (parsed.skills.length) {
        setSelectedSkills((current) => [...new Set([...current, ...parsed.skills])].slice(0, 20));
      }
    } catch (err) {
      console.error("[onboarding-resume] parse failed:", err);
      setResumeError("Could not read text from this PDF. You can still confirm your details manually below.");
      setResumeName(user?.displayName || "");
    } finally {
      setResumeReading(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      if (role === "customer") {
        await becomeWorker();
      }

      const uploadedDocs = await Promise.all(Object.entries(docs).flatMap(([type, files]) =>
        files.map(async (value) => ({
          type: type as DocType,
          fileName: value.fileName,
          fileUrl: await uploadCredential(value.file),
          uploadedAt: new Date().toISOString(),
          reviewState: "pending" as const,
        })),
      ));

      const workerId = await createWorkerProfile({
        uid: user!.uid,
        fullName: user!.displayName || "",
        phone: phone.trim().replace(/[\s-]/g, ""),
        email: user!.email || "",
        categoryId,
        serviceIds: allServiceIds.length ? allServiceIds : [categoryId],
        skills: selectedSkills.slice(0, 20),
        barangay,
        serviceAreas: [...new Set([barangay, ...serviceAreas])],
        bio: bio.trim(),
        specialtyDescription: specialtyDescription.trim(),
        yearsExperience: Number(years) || 0,
        serviceRate: Number(serviceRate) || 0,
        tesdaCertified: Boolean(docs.tesda_certificate?.length),
        verificationDocs: uploadedDocs,
      });

      if (resumeFile) {
        const resume: Resume = {
          fileName: resumeFile.name,
          fileUrl: resumeUrl,
          rawText: resumeParsed?.rawText ?? "",
          fullName: (resumeName || user?.displayName || "").trim(),
          email: user?.email || undefined,
          phone: phone.trim().replace(/[\s-]/g, "") || undefined,
          skills: selectedSkills.slice(0, 20),
          yearsExperience: Number(resumeYears || years) || undefined,
          certifications: resumeParsed?.certifications ?? [],
          confidence: resumeParsed?.confidence ?? "none",
          uploadedAt: new Date().toISOString(),
        };
        await saveResume(workerId, resume);
      }

      if (nonEmptyJobs.length > 0) {
        try {
          await createWorkerOffersBulk(
            workerId,
            nonEmptyJobs.map((job) => ({
              title: job.title.trim(),
              categoryId: job.categoryId || categoryId,
              description: job.description.trim(),
              priceFrom: Number(job.price || serviceRate) || 1,
              barangay: job.barangay || barangay,
            })),
          );
        } catch (offerErr) {
          console.warn("[onboarding] bulk job offers deferred:", offerErr);
        }
      }

      router.replace("/dashboard/worker");
    } catch (err) {
      console.error("[onboarding] submit failed:", err);
      const code = (err as { code?: string })?.code ?? "";
      setError(
        code === "permission-denied"
          ? "The server rejected this application. The Firestore rules for this project may not be the deployed version - check the browser console for the full error."
          : code === "unavailable"
            ? "Could not reach the database. Check your connection and try again."
            : "Could not submit your application. Please try again, and check the browser console for details.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (existing) return null;

  return (
    <DashboardShell
      eyebrow="Digital self-registration"
      title="Worker onboarding"
      subtitle="Set up your services, list your jobs, optionally attach a resume, and upload your verification documents."
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <div className="flex flex-col gap-4">
          {/* Stepper strip */}
          <ol className="flex flex-wrap items-center gap-2" aria-label="Registration steps">
            {STEPS.map((item, i) => (
              <li key={item.n} className="flex items-center gap-2">
                <span
                  className={cx(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-[14px] tracking-[-0.02em]",
                    step === item.n
                      ? "border border-ink-black bg-white font-medium text-ink-black shadow-[0_2px_3px_rgba(0,0,0,0.08)]"
                      : step > item.n
                        ? "text-stone-700"
                        : "text-stone-500",
                  )}
                >
                  <span
                    className={cx(
                      "flex h-4 w-4 items-center justify-center rounded-full text-[9px]",
                      step === item.n
                        ? "bg-ink-black text-newsprint"
                        : step > item.n
                          ? "bg-stone-200 text-stone-700"
                          : "border border-stone-200 text-stone-500",
                    )}
                  >
                    {step > item.n ? <Check size={9} strokeWidth={2.5} /> : item.n}
                  </span>
                  {item.name}
                </span>
                {i < STEPS.length - 1 ? (
                  <ChevronRight size={13} strokeWidth={1.5} className="text-stone-400" />
                ) : null}
              </li>
            ))}
          </ol>

          {error ? <Notice tone="alert">{error}</Notice> : null}

          {/* Step 1 */}
          {step === 1 ? (
            <Card className="flex flex-col gap-5 p-6">
              <div>
                <h2 className="text-[18px] leading-[1.3] font-medium tracking-[-0.36px] text-ink-black">
                  Services, jobs &amp; public profile
                </h2>
                <p className="caption mt-1">
                  Tell households what work you do, add as many job offers as you want, and optionally attach your resume.
                </p>
              </div>

              <Notice tone="warning">
                <span className="flex items-start gap-2">
                  <AlertTriangle size={16} strokeWidth={2} className="mt-0.5 shrink-0" />
                  <span>
                    <strong>Public visibility warning:</strong> The information you fill out below — your name, services, job offers, starting rates, skills, service areas, bio, and resume summary — <strong>will be seen in public</strong> on KoroHanap once your profile is approved. Do not include private information you do not want everyone to see. (Your email, mobile number, and verification IDs stay private.)
                  </span>
                </span>
              </Notice>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="ob-cat">
                    Primary service <span className="text-rose-700">*</span>
                  </label>
                  <select
                    id="ob-cat"
                    required
                    className="field"
                    value={categoryId}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setCategoryId(nextCat);
                      setExtraServiceIds((current) => current.filter((id) => id !== nextCat));
                    }}
                  >
                    <option value="">Select a service</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label" htmlFor="ob-brgy">
                    Home barangay <span className="text-rose-700">*</span>
                  </label>
                  <select
                    id="ob-brgy"
                    required
                    className="field"
                    value={barangay}
                    onChange={(e) => setBarangay(e.target.value)}
                  >
                    <option value="">Select a barangay</option>
                    {BARANGAYS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label" htmlFor="ob-years">
                    Years of experience <span className="text-rose-700">*</span>
                  </label>
                  <input
                    id="ob-years"
                    type="number"
                    min={0}
                    required
                    className="field"
                    inputMode="numeric"
                    value={years}
                    onChange={(e) => setYears(e.target.value)}
                    placeholder="8"
                  />
                </div>

                <div>
                  <label className="label" htmlFor="ob-rate">
                    Starting service rate (PHP) <span className="text-rose-700">*</span>
                  </label>
                  <input
                    id="ob-rate"
                    type="number"
                    min={1}
                    required
                    className="field"
                    inputMode="decimal"
                    value={serviceRate}
                    onChange={(e) => setServiceRate(e.target.value)}
                    placeholder="450"
                  />
                  <p className="caption mt-1">Starting service rate, not an hourly wage. Agree final pricing in chat.</p>
                </div>
              </div>

              {/* Multi-service selector */}
              <fieldset className="rounded-lg border border-stone-200 bg-bone/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <legend className="label mb-0">
                    Additional services you also offer ({allServiceIds.length} selected)
                  </legend>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="text-xs font-medium text-ink-black underline underline-offset-2"
                      onClick={() => setExtraServiceIds(categories.map((c) => c.id).filter((id) => id !== categoryId))}
                    >
                      Select all
                    </button>
                    {extraServiceIds.length > 0 ? (
                      <button
                        type="button"
                        className="text-xs text-stone-600 underline underline-offset-2"
                        onClick={() => setExtraServiceIds([])}
                      >
                        Clear extras
                      </button>
                    ) : null}
                  </div>
                </div>
                <p className="caption mt-1">
                  Offer more than one trade? Check every extra service category you can take jobs for.
                </p>
                <div className="mt-3 grid max-h-48 gap-2 overflow-auto sm:grid-cols-2">
                  {categories.filter((c) => c.id !== categoryId).map((c) => {
                    const checked = extraServiceIds.includes(c.id);
                    return (
                      <label key={c.id} className={cx(
                        "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors",
                        checked ? "border-ink-black bg-white font-medium text-ink-black" : "border-stone-200 bg-white/70 text-stone-700",
                      )}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setExtraServiceIds((current) =>
                            checked ? current.filter((id) => id !== c.id) : [...current, c.id]
                          )}
                          className="accent-ink-black"
                        />
                        {c.name}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Specific skills & jobs */}
              <fieldset className="rounded-lg border border-stone-200 bg-bone/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <legend className="label mb-0">
                    Specific jobs &amp; skills ({selectedSkills.length}/20)
                  </legend>
                </div>
                <p className="caption mt-1">
                  Check skills from your selected services or type custom jobs below. These appear on your public profile.
                </p>
                {availableSkills.length > 0 ? (
                  <div className="mt-3 grid max-h-44 gap-2 overflow-auto sm:grid-cols-2">
                    {availableSkills.map((skill) => {
                      const checked = selectedSkills.includes(skill);
                      return (
                        <label key={skill} className={cx(
                          "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs",
                          checked ? "border-ink-black bg-white font-medium text-ink-black" : "border-stone-200 bg-white/70 text-stone-700",
                        )}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!checked && selectedSkills.length >= 20}
                            onChange={() => setSelectedSkills((current) =>
                              checked ? current.filter((s) => s !== skill) : current.length < 20 ? [...current, skill] : current
                            )}
                            className="accent-ink-black"
                          />
                          {skill}
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="caption mt-2">Choose a primary service above to see suggested skills, or type your own below.</p>
                )}
                <div className="mt-3 flex gap-2">
                  <input
                    className="field"
                    value={customSkill}
                    onChange={(e) => setCustomSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomSkill();
                      }
                    }}
                    placeholder="Add another job skill (e.g. Solar panel setup)"
                    maxLength={60}
                  />
                  <button
                    type="button"
                    className="btn-neutral btn-sm shrink-0"
                    disabled={customSkill.trim().length < 2 || selectedSkills.length >= 20}
                    onClick={addCustomSkill}
                  >
                    <Plus size={13} /> Add skill
                  </button>
                </div>
              </fieldset>

              {/* Tons of job offers builder right in onboarding */}
              <section className="rounded-xl border border-periwinkle/50 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[15px] font-semibold text-ink-black">
                      Add job offers to your profile ({nonEmptyJobs.length} ready)
                    </h3>
                    <p className="caption mt-1">
                      Add as many jobs/services as you want right now (up to 50) so your profile is ready for households as soon as you are verified.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    disabled={draftJobs.length >= 50}
                    onClick={() => addDraftJob()}
                  >
                    <Plus size={13} strokeWidth={2} />
                    Add a job ({draftJobs.length}/50)
                  </button>
                </div>

                <Notice tone="warning" className="mt-3">
                  <span className="flex items-start gap-2">
                    <AlertTriangle size={15} strokeWidth={2} className="mt-0.5 shrink-0" />
                    <span>
                      <strong>Public disclaimer:</strong> Every job title, rate, service area, and description you list here will be <strong>visible to the public</strong> on KoroHanap.
                    </span>
                  </span>
                </Notice>

                {allServiceIds.length > 0 ? (
                  <div className="mt-3">
                    <p className="caption mb-1.5">Quick-add jobs from your selected trades:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {allServiceIds.flatMap((id) =>
                        (SKILLS_BY_CATEGORY[id] ?? []).slice(0, 4).map((skill) => ({ id, skill }))
                      ).slice(0, 12).map(({ id, skill }) => (
                        <button
                          key={`${id}-${skill}`}
                          type="button"
                          disabled={draftJobs.length >= 50}
                          onClick={() => addDraftJob(skill, id)}
                          className="rounded-full border border-stone-200 bg-bone px-2.5 py-1 text-xs text-ink-black transition-colors hover:border-ink-black hover:bg-white"
                        >
                          + {skill}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {draftJobs.length > 0 ? (
                  <div className="mt-4 flex flex-col gap-3">
                    {draftJobs.map((job, idx) => (
                      <div key={job.id} className="rounded-lg border border-stone-200 bg-bone/50 p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink-black">Job offer #{idx + 1}</span>
                          <button
                            type="button"
                            className="btn-ghost btn-sm text-stone-600"
                            onClick={() => removeDraftJob(job.id)}
                          >
                            <Trash2 size={12} /> Remove
                          </button>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="label" htmlFor={`ob-job-title-${job.id}`}>Job title</label>
                            <input
                              id={`ob-job-title-${job.id}`}
                              className="field"
                              value={job.title}
                              onChange={(e) => updateDraftJob(job.id, { title: e.target.value })}
                              placeholder="e.g. Faucet & pipe leak repair"
                              maxLength={120}
                            />
                          </div>
                          <div>
                            <label className="label" htmlFor={`ob-job-cat-${job.id}`}>Service category</label>
                            <select
                              id={`ob-job-cat-${job.id}`}
                              className="field"
                              value={job.categoryId}
                              onChange={(e) => updateDraftJob(job.id, { categoryId: e.target.value })}
                            >
                              <option value="">Use primary service</option>
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="label" htmlFor={`ob-job-price-${job.id}`}>Starting rate (PHP)</label>
                            <input
                              id={`ob-job-price-${job.id}`}
                              className="field"
                              inputMode="decimal"
                              value={job.price}
                              onChange={(e) => updateDraftJob(job.id, { price: e.target.value })}
                              placeholder={serviceRate || "500"}
                            />
                          </div>
                          <div>
                            <label className="label" htmlFor={`ob-job-brgy-${job.id}`}>Area</label>
                            <select
                              id={`ob-job-brgy-${job.id}`}
                              className="field"
                              value={job.barangay}
                              onChange={(e) => updateDraftJob(job.id, { barangay: e.target.value })}
                            >
                              <option value="">Use home barangay</option>
                              {BARANGAYS.map((b) => (
                                <option key={b} value={b}>{b}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="mt-2.5">
                          <label className="label" htmlFor={`ob-job-desc-${job.id}`}>Scope / details (optional, min 10 chars if filled)</label>
                          <textarea
                            id={`ob-job-desc-${job.id}`}
                            className="field min-h-[58px] resize-y"
                            value={job.description}
                            onChange={(e) => updateDraftJob(job.id, { description: e.target.value })}
                            placeholder="Describe what is included in this job"
                            maxLength={2000}
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn-neutral btn-sm self-start"
                      disabled={draftJobs.length >= 50}
                      onClick={() => addDraftJob()}
                    >
                      <Plus size={13} /> Add another job ({draftJobs.length}/50)
                    </button>
                  </div>
                ) : (
                  <p className="caption mt-3">No extra job offers added yet. Click &ldquo;Add a job&rdquo; or pick a quick-add skill above to list jobs right away.</p>
                )}
                {!jobsValid ? (
                  <p className="attention mt-2 text-xs">
                    Each added job needs a title (at least 3 characters), a starting rate above ₱0, and if you include a description, at least 10 characters.
                  </p>
                ) : null}
              </section>

              {/* Optional Resume upload during onboarding */}
              <section className="rounded-xl border border-stone-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink-black">
                    <FileText size={15} />
                    Upload resume (optional)
                  </h3>
                  {resumeFile ? (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setResumeFile(null);
                        setResumeUrl("");
                        setResumeParsed(null);
                        setResumeError("");
                      }}
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  ) : null}
                </div>

                <Notice tone="warning" className="mt-3">
                  <span className="flex items-start gap-2">
                    <AlertTriangle size={15} strokeWidth={2} className="mt-0.5 shrink-0" />
                    <span>
                      <strong>Public resume warning:</strong> Your resume summary, name, years of experience, and detected skills will be <strong>seen in public</strong> on your profile. Avoid putting private home addresses, government ID numbers, or sensitive details in your resume.
                    </span>
                  </span>
                </Notice>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label className="btn-neutral btn-sm cursor-pointer">
                    {resumeReading ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Reading PDF…
                      </>
                    ) : (
                      <>
                        <Upload size={13} />
                        {resumeFile ? "Replace resume" : "Upload resume (PDF or image)"}
                      </>
                    )}
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={resumeReading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void onPickResume(f);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                  {resumeFile ? <span className="text-xs font-medium text-ink-black">{resumeFile.name}</span> : null}
                </div>

                {resumeError ? <Notice tone="alert" className="mt-3">{resumeError}</Notice> : null}
                {resumeParsed ? (
                  <Notice className="mt-3">
                    {resumeParsed.confidence === "none"
                      ? "No readable text found in this file (likely a scan). You can review your details below."
                      : describeConfidence(resumeParsed.confidence)}
                  </Notice>
                ) : null}

                {resumeFile ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="ob-res-name">Name shown on resume</label>
                      <input
                        id="ob-res-name"
                        className="field"
                        value={resumeName}
                        onChange={(e) => setResumeName(e.target.value)}
                        placeholder={user?.displayName || "Full name"}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="ob-res-years">Years of experience on resume</label>
                      <input
                        id="ob-res-years"
                        className="field"
                        inputMode="numeric"
                        value={resumeYears}
                        onChange={(e) => setResumeYears(e.target.value)}
                        placeholder={years || "5"}
                      />
                    </div>
                  </div>
                ) : null}
              </section>

              <div>
                <label className="label" htmlFor="ob-phone">
                  Mobile number for accepted-job contact <span className="text-rose-700">*</span>
                </label>
                <input
                  id="ob-phone"
                  type="tel"
                  className="field"
                  required
                  pattern="(09[0-9]{9}|[+]639[0-9]{9})"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0917 000 0000"
                />
                <p className="caption mt-1">Kept private until you accept a household&apos;s request.</p>
              </div>

              <div>
                <label className="label" htmlFor="ob-bio">
                  About your work <span className="text-rose-700">*</span>
                </label>
                <textarea
                  id="ob-bio"
                  required
                  minLength={20}
                  className="field min-h-[100px] resize-y"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="What you specialise in, the kinds of jobs you take, and anything a household should know."
                />
                <p className="caption mt-1">
                  At least 20 characters. This appears on your public profile if you choose to display it.
                </p>
              </div>

              <div>
                <label className="label" htmlFor="ob-specialty">
                  Your specific expertise <span className="text-rose-700">*</span>
                </label>
                <input
                  id="ob-specialty"
                  className="field"
                  value={specialtyDescription}
                  onChange={(e) => setSpecialtyDescription(e.target.value)}
                  placeholder="e.g. Tile installer, cabinet maker, leak repair"
                  maxLength={100}
                  required
                />
                <p className="caption mt-1">Type the specific work you do within your main service (shown publicly).</p>
              </div>

              <fieldset>
                <legend className="label">Barangays you can travel to</legend>
                <p className="caption mb-2">Select every area you serve. Your home barangay is included automatically.</p>
                <div className="grid max-h-48 gap-2 overflow-auto rounded-md border border-stone-200 p-3 sm:grid-cols-2">
                  {BARANGAYS.filter((item) => item !== barangay).map((item) => (
                    <label key={item} className="flex items-center gap-2 text-sm text-stone-700">
                      <input type="checkbox" checked={serviceAreas.includes(item)} onChange={() => setServiceAreas((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} className="accent-ink-black" />
                      {item}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex items-start gap-2.5 rounded-lg border-2 border-gold bg-gold-100/75 p-3.5 text-[13px] leading-relaxed text-navy">
                <input type="checkbox" checked={publicInfoAcknowledged} onChange={(event) => setPublicInfoAcknowledged(event.target.checked)} className="mt-1 accent-ink-black" />
                <span><strong>Public profile disclaimer:</strong> I understand that my name, photo, services, job offers, starting rates, skills, resume summary, service areas, and profile details will be visible in public to people browsing KoroHanap. My signup email, phone number, and verification documents remain private.</span>
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!step1Valid}
                  onClick={() => setStep(2)}
                >
                  Continue to documents
                  <ChevronRight size={14} strokeWidth={1.5} />
                </button>
              </div>
            </Card>
          ) : null}

          {/* Step 2 */}
          {step === 2 ? (
            <Card className="flex flex-col gap-4 p-6">
              <div>
                <h2 className="text-[18px] leading-[1.3] font-medium tracking-[-0.36px] text-ink-black">
                  Document upload
                </h2>
                <p className="mt-1.5 text-[13px] leading-[1.45] text-stone-600">
                  A government ID and barangay or police clearance are
                  required. A recommendation letter is optional. You may add
                  more than one TESDA certificate.
                </p>
              </div>

              <Notice>
                <strong>Private review only:</strong> Unlike your job offers, services, and resume summary, the government ID and clearance files uploaded here are kept private and viewed only by KoroHanap administrators.
              </Notice>

              <ul className="flex flex-col gap-3">
                {(Object.keys(DOC_TYPES) as DocType[]).map((type) => {
                  const meta = DOC_TYPES[type];
                  const uploaded = docs[type] ?? [];
                  const multiple = type === "tesda_certificate";
                  return (
                    <li
                      key={type}
                      className="flex flex-col gap-2 rounded-md border border-stone-200 bg-bone p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[14px] font-medium tracking-[-0.02em] text-ink-black">
                            {meta.label}
                          </p>
                          <Badge tone={meta.requirement === "mandatory" ? "neutral" : "muted"}>
                            {meta.requirement === "mandatory" ? "Mandatory" : "Optional"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[12px] leading-[1.45] text-stone-600">
                          {meta.purpose}
                        </p>
                        {uploaded.map((item, index) => (
                          <p key={`${item.fileName}-${index}`} className="mt-1.5 flex items-center gap-2 truncate text-[12px] text-ink-black">
                            <span className="truncate">{item.fileName}</span>
                            <button type="button" className="btn-ghost px-1" aria-label={`Remove ${item.fileName}`} onClick={() => setDocs((prev) => ({ ...prev, [type]: (prev[type] ?? []).filter((_, i) => i !== index) }))}><Trash2 size={12} /></button>
                          </p>
                        ))}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <label className="btn-neutral btn-sm cursor-pointer">
                          <FileUp size={13} strokeWidth={1.5} />
                          {multiple ? "Add certificate" : uploaded.length ? "Replace" : "Upload"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setDocs((prev) => ({
                                ...prev,
                                [type]: multiple
                                  ? [...(prev[type] ?? []), { fileName: file.name, file }].slice(0, 8)
                                  : [{ fileName: file.name, file }],
                              }));
                              e.currentTarget.value = "";
                            }}
                          />
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex justify-between">
                <button type="button" className="btn-neutral" onClick={() => setStep(1)}>
                  Back
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!step2Valid}
                  onClick={() => setStep(3)}
                >
                  Review application
                  <ChevronRight size={14} strokeWidth={1.5} />
                </button>
              </div>
            </Card>
          ) : null}

          {/* Step 3 */}
          {step === 3 ? (
            <Card className="flex flex-col gap-4 p-6">
              <div>
                <h2 className="text-[18px] leading-[1.3] font-medium tracking-[-0.36px] text-ink-black">
                  Review &amp; submit
                </h2>
                <p className="mt-1.5 text-[13px] leading-[1.45] text-stone-600">
                  Check everything below, then submit for background review.
                </p>
              </div>

              <dl className="grid gap-4 border-y border-stone-200 py-5 sm:grid-cols-3">
                {[
                  ["Primary service", categories.find((c) => c.id === categoryId)?.name ?? "—"],
                  ["Total services", `${allServiceIds.length} selected`],
                  ["Job offers", `${nonEmptyJobs.length} listed`],
                  ["Barangay", barangay],
                  ["Experience", `${years || 0} years`],
                  ["Starting service rate", `${formatPeso(Number(serviceRate) || 0)}`],
                  ["Skills", `${selectedSkills.length} selected`],
                  ["Resume", resumeFile ? resumeFile.name : "Not attached"],
                  ["Mobile", phone || "—"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="caption">{label}</dt>
                    <dd className="mt-1 text-[14px] tracking-[-0.02em] text-ink-black">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div>
                <p className="label">Submitted credentials (private)</p>
                <ul className="flex flex-col gap-1.5">
                  {mandatoryDocs.map((type) => (
                    <li key={type} className="flex items-center gap-2 text-[13px]">
                      <Check size={12} strokeWidth={2} className="text-ink-black" />
                      {DOC_TYPES[type].label}
                    </li>
                  ))}
                  {docs.tesda_certificate?.length ? (
                    <li className="flex items-center gap-2 text-[13px]">
                      <Check size={12} strokeWidth={2} className="text-ink-black" />
                      {docs.tesda_certificate.length} {DOC_TYPES.tesda_certificate.label}{docs.tesda_certificate.length > 1 ? "s" : ""}
                    </li>
                  ) : null}
                  {docs.recommendation_letter?.length ? <li className="flex items-center gap-2 text-[13px]"><Check size={12} strokeWidth={2} className="text-ink-black" />Optional recommendation letter</li> : null}
                </ul>
              </div>

              <Notice tone="warning">
                <strong>Public information reminder:</strong> Once an administrator approves your account (within 24–48 hours), your services, job offers, skills, rates, and resume summary will appear publicly in the directory.
              </Notice>

              <div className="flex justify-between">
                <button type="button" className="btn-neutral" onClick={() => setStep(2)}>
                  Back
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={submit}
                  disabled={busy}
                >
                  {busy ? (
                    <>
                      <Loader2 size={14} strokeWidth={1.5} className="animate-spin" />
                      Submitting
                    </>
                  ) : (
                    "Submit for verification"
                  )}
                </button>
              </div>
            </Card>
          ) : null}
        </div>

        {/* Side rail */}
        <div className="flex flex-col gap-3 lg:sticky lg:top-20">
          <Card className="flex flex-col gap-3 p-5">
            <p className="caption">What happens next</p>
            <ol className="flex flex-col gap-2.5">
              {[
                "Admin reviews your submitted ID and clearance",
                "Background check completes within 24 to 48 hours",
                "Profile, services & job offers go live publicly",
                "Job requests arrive by email and in-app",
              ].map((text, i) => (
                <li key={text} className="flex gap-2 text-[13px] leading-[1.45] text-stone-700">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-bone text-[9px] tabular-nums text-stone-600">
                    {i + 1}
                  </span>
                  {text}
                </li>
              ))}
            </ol>
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <p className="caption">Prefer in-person registration?</p>
            <p className="text-[13px] leading-[1.45] text-stone-600">
              Visit a walk-in service point and staff can help scan documents
              and set up your worker profile.
            </p>
            <ul className="flex flex-col gap-2 border-t border-stone-200 pt-3">
              {SERVICE_POINTS.map((point) => (
                <li key={point} className="flex gap-2 text-[12px] leading-[1.45] text-stone-700">
                  <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-stone-400" />
                  {point}
                </li>
              ))}
            </ul>
          </Card>

        </div>
      </div>
    </DashboardShell>
  );
}
