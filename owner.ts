/**
 * Administrative deployment operation. Never take the owner ID from a request.
 * The caller must separately enforce Sites authentication and the owner policy.
 * No account is created. A missing binding or owner row fails closed.
 */
export const OWNER_REPAIR_AUTHORITY = 'deployment-owner-repair@cbf-957.invalid'

export async function ensureOwner(env:{DB:any;CBF_OWNER_ID?:unknown}):Promise<boolean> {
  const id=env.CBF_OWNER_ID
  if (typeof id!=='string' || !id || id.length>512 || /[\s,\p{Cc}\p{Cf}]/u.test(id)) return false
  const db=env.DB
  // The registry is populated exclusively from authenticated Sites identities.
  // A fresh binding cannot register itself or take access based on email.
  const read=db.prepare(`SELECT email,role,
      EXISTS(SELECT 1 FROM order_members WHERE id<>? AND role='admin') AS others
      FROM order_members WHERE id=?`).bind(id,id)
  const member=await read.first()
  if (!member || typeof member.email!=='string' || member.email.length>320 ||
      !/^[^\s,@]+@[^\s,@]+$/.test(member.email)) return false
  if (member.role==='admin' && !member.others) return true

  // The actor is the authorizing owner ID. The audit marker distinguishes this
  // service transaction from a member's interactive role change. Record the
  // true subject email and the previous role from inside the same transaction.
  const now=new Date().toISOString()
  const grant=`id=? AND email=? AND role<>'admin'`
  const revoke=`id<>? AND role='admin' AND EXISTS
      (SELECT 1 FROM order_members WHERE id=? AND email=? AND role='admin')`
  const result=await db.batch([
    db.prepare(`INSERT INTO order_access_log
      (at_time,actor,actor_email,subject,subject_email,previous_role,new_role)
      SELECT ?,id,?,id,email,role,'admin' FROM order_members WHERE ${grant}`)
      .bind(now,OWNER_REPAIR_AUTHORITY,id,member.email),
    db.prepare(`UPDATE order_members SET role='admin', role_token=? WHERE ${grant}`)
      .bind(crypto.randomUUID(),id,member.email),
    db.prepare(`INSERT INTO order_access_log
      (at_time,actor,actor_email,subject,subject_email,previous_role,new_role)
      SELECT ?,?,?,id,email,role,'pending' FROM order_members WHERE ${revoke} ORDER BY id`)
      .bind(now,id,OWNER_REPAIR_AUTHORITY,id,id,member.email),
    db.prepare(`UPDATE order_members SET role='pending', role_token=lower(hex(randomblob(16)))
      WHERE ${revoke}`).bind(id,id,member.email),
    read
  ])
  const owner=result[4].results[0]
  return owner?.role==='admin' && !owner.others
}
