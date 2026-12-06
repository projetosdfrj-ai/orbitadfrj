export function canDeleteContribution(item:{authorId?:string;sample?:boolean},userId:string):boolean {
 return Boolean(userId && !item.sample && item.authorId && item.authorId===userId);
}
