// A link that is not drawn while it leads to a held tool, so no page sends people to a closed door
// (see config/heldTools.ts). Files that link to those tools import it in place of the router's Link.
import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { heldToolAt } from '../../config/heldTools';

export function OpenLink(props: LinkProps) {
  if (typeof props.to === 'string' && heldToolAt(props.to)) return null;
  return <Link {...props} />;
}
