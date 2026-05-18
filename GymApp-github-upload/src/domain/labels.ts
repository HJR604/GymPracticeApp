import type { BodySide, DailyGoalType, ExerciseCategory, ExerciseGroup, ExerciseType, RecoveryType, SetKind, WorkoutFeeling } from "./models";

export const exerciseTypeLabels: Record<ExerciseType, string> = {
  strength: "普通",
  unilateral: "单侧",
  timed: "计时"
};

export const exerciseCategoryLabels: Record<ExerciseCategory, string> = {
  warmupMobility: "热身灵活性",
  core: "核心",
  cardioPlyo: "心肺与跑跳",
  upperHeavy: "上肢大重量",
  lowerHeavy: "下肢大重量",
  lowerUnilateral: "下肢单侧",
  upperUnilateral: "上肢单侧"
};

export const feelingLabels: Record<WorkoutFeeling, string> = {
  easy: "轻松",
  normal: "正常",
  tired: "累",
  bad: "状态差"
};

export const exerciseGroupLabels: Record<ExerciseGroup, string> = {
  warmup: "热身",
  main: "主项",
  accessory: "辅助",
  core: "核心",
  mobility: "拉伸",
  other: "其他"
};

export const setKindLabels: Record<SetKind, string> = {
  warmup: "热身",
  working: "正式"
};

export const dailyGoalTypeLabels: Record<DailyGoalType, string> = {
  strength: "力量",
  power: "爆发",
  recovery: "恢复",
  mobility: "灵活性",
  core: "核心",
  skill: "技术",
  rest: "休息"
};

export const recoveryTypeLabels: Record<RecoveryType, string> = {
  stretch: "拉伸",
  foamRoll: "泡沫轴",
  mobility: "灵活性",
  massage: "按摩",
  heat: "热敷",
  ice: "冰敷",
  other: "其他"
};

export const bodySideLabels: Record<BodySide, string> = {
  left: "左",
  right: "右",
  both: "双侧",
  na: "不适用"
};
