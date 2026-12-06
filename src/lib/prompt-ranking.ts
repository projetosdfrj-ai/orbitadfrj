export type PromptSignals={average?:number;votes?:number;saves?:number;comments?:number};
// Two points per star in the average, three per save, one per comment.
export function promptScore(s:PromptSignals={}):number {
 return (s.votes?Math.max(0,Math.min(5,s.average||0))*2:0)+Math.max(0,s.saves||0)*3+Math.max(0,s.comments||0);
}
