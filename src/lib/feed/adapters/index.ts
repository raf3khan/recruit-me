import type { Adapter, Ats } from "../types";
import { ashby } from "./ashby";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";
import { smartrecruiters } from "./smartrecruiters";
import { workable } from "./workable";

export const ADAPTERS: Record<Ats, Adapter> = { greenhouse, lever, ashby, workable, smartrecruiters };
