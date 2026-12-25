# Gates are technical controls

Agents are stopped from merging, releasing and changing production by branch protection, required checks and a command hook, not only by instructions, because instructions can be forgotten in a long session. The hook prevents mistakes but is not a security boundary: a determined process could get around it. The stronger protection is to keep production credentials out of agent sessions. GitHub's free plan does not enforce branch protection on private repositories, so those rely on the hook and the owner.
