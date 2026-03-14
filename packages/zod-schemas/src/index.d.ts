import { z } from 'zod';
export declare const CreateCycleSchema: z.ZodObject<{
    name: z.ZodString;
    type: z.ZodEnum<{
        manager: "manager";
        360: "360";
        peer: "peer";
        self: "self";
        upward: "upward";
    }>;
    startsAt: z.ZodString;
    endsAt: z.ZodString;
    templateId: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type CreateCycleInput = z.infer<typeof CreateCycleSchema>;
export declare const UpdateFrequencySchema: z.ZodObject<{
    frequency: z.ZodEnum<{
        weekly: "weekly";
        biweekly: "biweekly";
        monthly: "monthly";
        quarterly: "quarterly";
    }>;
    frequencyDays: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>;
export type UpdateFrequencyInput = z.infer<typeof UpdateFrequencySchema>;
export declare const CompareQuerySchema: z.ZodObject<{
    cycleIds: z.ZodArray<z.ZodString>;
}, z.core.$strip>;
export type CompareQueryInput = z.infer<typeof CompareQuerySchema>;
export declare const CreateSnapshotSchema: z.ZodObject<{
    name: z.ZodString;
    selectedCycleIds: z.ZodArray<z.ZodString>;
    config: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
export type CreateSnapshotInput = z.infer<typeof CreateSnapshotSchema>;
export declare const SubmitResponseSchema: z.ZodObject<{
    token: z.ZodString;
    answers: z.ZodArray<z.ZodObject<{
        questionId: z.ZodString;
        rating: z.ZodOptional<z.ZodNumber>;
        textAnswer: z.ZodOptional<z.ZodString>;
        choiceAnswer: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type SubmitResponseInput = z.infer<typeof SubmitResponseSchema>;
