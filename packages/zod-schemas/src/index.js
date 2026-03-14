"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubmitResponseSchema = exports.CreateSnapshotSchema = exports.CompareQuerySchema = exports.UpdateFrequencySchema = exports.CreateCycleSchema = void 0;
const zod_1 = require("zod");
exports.CreateCycleSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(255),
    type: zod_1.z.enum(['360', 'peer', 'manager', 'self', 'upward']),
    startsAt: zod_1.z.string().datetime(),
    endsAt: zod_1.z.string().datetime(),
    templateId: zod_1.z.string().uuid().optional(),
});
exports.UpdateFrequencySchema = zod_1.z.object({
    frequency: zod_1.z.enum(['weekly', 'biweekly', 'monthly', 'quarterly']),
    frequencyDays: zod_1.z.number().int().positive().optional(),
});
exports.CompareQuerySchema = zod_1.z.object({
    cycleIds: zod_1.z.array(zod_1.z.string().uuid()).min(2).max(5),
});
exports.CreateSnapshotSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(255),
    selectedCycleIds: zod_1.z.array(zod_1.z.string().uuid()).min(2).max(5),
    config: zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()).optional(),
});
exports.SubmitResponseSchema = zod_1.z.object({
    token: zod_1.z.string().uuid(),
    answers: zod_1.z.array(zod_1.z.object({
        questionId: zod_1.z.string().uuid(),
        rating: zod_1.z.number().int().min(1).max(10).optional(),
        textAnswer: zod_1.z.string().max(5000).optional(),
        choiceAnswer: zod_1.z.array(zod_1.z.string()).optional(),
    })),
});
//# sourceMappingURL=index.js.map