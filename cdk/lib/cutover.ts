/**
 * True once the scripted Prod cutover (docs/specs/02-infrastructure.md section 7)
 * has moved writenow.social and the legacy data to the new stacks. Until then Prod
 * serves from its default URLs and deploys nothing that touches a legacy resource.
 */
export const PROD_CUTOVER_COMPLETE = false;
