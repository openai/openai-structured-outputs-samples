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

// A streaming snapshot can stop partway through any object or array.
type Resume = z.infer<typeof ResumeSchema>
export type ExperienceItem = Partial<Resume['workExperience'][number]>
export type EducationItem = Partial<Resume['education'][number]>
export type Skill = Partial<Resume['skills'][number]>
export type ResumeValues = Partial<
  Pick<Resume, 'name' | 'title' | 'location'>
> & {
  contactInfo?: Partial<Resume['contactInfo']>
  workExperience?: ExperienceItem[]
  education?: EducationItem[]
  skills?: Skill[]
}

// Only the server sets this marker, after validating the final response.
export type ResumeSnapshot = ResumeValues & { completed?: boolean }
