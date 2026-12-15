// zod (directly, and inside the AI SDK) probes for JIT support with Function(""), which the site's CSP (no
// 'unsafe-eval') blocks and reports as an error in every visitor's console. Validation works the same without
// it. Imported first by each client module that validates with zod, so it runs before any parse.
import { z } from "zod";

z.config({ jitless: true });
