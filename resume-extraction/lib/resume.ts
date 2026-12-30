import { z } from 'zod'

// Strict outputs require every field. Use empty strings and arrays for missing data.
export const ResumeSchema = z.object({
  name: z.string(),
  title: z.string(),
  location: z.string(),
  contactInfo: z.object({
    email: z.string(),
    website: z.string(),
    linkedin: z.string(),
    twitter: z.string(),
    github: z.string()
  }),
  workExperience: z
    .array(
      z.object({
        startYear: z.string(),
        endYear: z.string(),
        title: z.string(),
        company: z.string(),
        location: z.string(),
        description: z.string()
      })
    )
    .describe('Work experience, ordered from the most recent to the oldest.'),
  education: z
    .array(
      z.object({
        startYear: z.string(),
        endYear: z.string(),
        degree: z.string(),
        institution: z.string(),
        location: z.string(),
        description: z.string()
      })
    )
    .describe('Education, ordered from the most recent to the oldest.'),
  skills: z.array(z.object({ name: z.string() }))
})

// Previews may stop inside any object, but fields must still be safe to render.
const { contactInfo, workExperience, education, skills } = ResumeSchema.shape
export const ResumePreviewSchema = ResumeSchema.extend({
  contactInfo: contactInfo.partial(),
  workExperience: workExperience.element.partial().array(),
  education: education.element.partial().array(),
  skills: skills.element.partial().array()
}).partial()

export type ResumeValues = z.infer<typeof ResumePreviewSchema>
export type ExperienceItem = NonNullable<ResumeValues['workExperience']>[number]
export type EducationItem = NonNullable<ResumeValues['education']>[number]
export type Skill = NonNullable<ResumeValues['skills']>[number]

// Only the server sets this marker, after validating the final response.
export type ResumeSnapshot = ResumeValues & { completed?: boolean }
