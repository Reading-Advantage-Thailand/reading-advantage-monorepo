import { db } from "@reading-advantage/db";
import { studentLogin as sl } from "@reading-advantage/domain";
import { getAccountAdapter } from "@/lib/account-adapter";
import { signInResponse, studentHandler, studentLoginStore as store, teacherHandler } from "./http";

/** The account adapter the student-login use-cases receive as `params.adapter` (D25). */
const accountAdapter = getAccountAdapter();

/**
 * The adapter as the roster read takes it. The domain calls `liveForPeople`
 * only for a non-empty class, so the at-least-one request type of the
 * adapter is safe there.
 */
const rosterAdapter = accountAdapter as unknown as Parameters<typeof sl.getClassLoginRoster>[0]["adapter"];

/** POST: teacher starts the class login session. Returns the code once. */
export const startClass = teacherHandler(sl.classSessionStartInput, async ({ user, meta, input }) =>
  sl.classSessionStartOutput.parse(await sl.startClassSession({ db, user, actor: meta, input })),
);

/** POST: teacher ends the class login session. */
export const endClass = teacherHandler(sl.classSessionEndInput, ({ user, meta, input }) =>
  sl.endClassSession({ db, user, actor: meta, input }),
);

/** POST: teacher assigns picture passwords to students that have none. Returns the sequences once. */
export const assignPictures = teacherHandler(sl.assignPicturePasswordsInput, ({ user, meta, input }) =>
  sl.assignPicturePasswords({ db, user, meta, input }),
);

/** POST: teacher resets the picture password of one student. Returns the new sequence once. */
export const resetPicture = teacherHandler(sl.resetPicturePasswordInput, ({ user, meta, input }) =>
  sl.resetPicturePassword({ db, user, meta, input, adapter: accountAdapter }),
);

/** POST: teacher turns the picture password of the class on or off. */
export const setPictureSetting = teacherHandler(sl.picturePasswordSettingInput, async ({ user, meta, input }) => {
  await sl.setPicturePasswordEnabled({ db, user, meta, input });
  return { enabled: input.enabled };
});

/** POST: teacher reads the students who are locked now. */
export const listLockouts = teacherHandler(sl.assignPicturePasswordsInput, async ({ user, input }) => ({
  locked: await sl.getClassLockouts({ db, user, input }),
}));

/** POST: student enters a code and gets the name list. */
export const enterCode = studentHandler(sl.codeEntryInput, async ({ meta, input }) => ({
  body: await sl.getNameListForCode({ db, store, ip: meta.ip, input }),
}));

/** POST: student signs in with the picture password. Sets the session cookie. */
export const pictureSignIn = studentHandler(sl.picturePasswordSignInInput, async ({ meta, input }) =>
  signInResponse(await sl.signInWithPicture({ db, store, meta, input, adapter: accountAdapter })),
);

/** POST: student signs in with code and name when the class picture password is off. */
export const codeOnlySignIn = studentHandler(sl.codeOnlySignInInput, async ({ meta, input }) =>
  signInResponse(await sl.signInWithCodeOnly({ db, store, meta, input, adapter: accountAdapter })),
);

/** POST: student scans a QR card and signs in. Sets the session cookie. */
export const qrSignIn = studentHandler(sl.qrTokenSignInInput, async ({ meta, input }) =>
  signInResponse(await sl.signInWithCardToken({ db, store, meta, input, adapter: accountAdapter })),
);

/** POST: teacher gives one student a new card token. Returns the raw token once. */
export const rotateCard = teacherHandler(sl.rotateCardTokenInput, ({ user, meta, input }) =>
  sl.rotateCardToken({ db, user, meta, input, adapter: accountAdapter }),
);

/** POST: teacher issues card tokens to the students of a class that have none. Returns the raw tokens once. */
export const issueCards = teacherHandler(sl.issueCardTokensInput, async ({ user, meta, input }) => ({
  cards: await sl.issueClassCardTokens({ db, user, meta, input }),
}));

/** POST: teacher reads the live sign-in roster of the class (status, setting, students). */
export const readRoster = teacherHandler(sl.classLoginRosterInput, async ({ user, input }) =>
  sl.classLoginRosterOutput.parse(await sl.getClassLoginRoster({ db, user, input, adapter: rosterAdapter })),
);

/** POST: teacher sets new initial passwords for the class (class sheet). Returns the plain passwords once. */
export const resetPasswords = teacherHandler(sl.resetClassPasswordsInput, async ({ user, meta, input }) =>
  sl.resetClassPasswordsOutput.parse(await sl.resetClassPasswords({ db, store, user, meta, input, adapter: accountAdapter })),
);

/** POST: teacher sets a new password for one student of the class. Returns the plain password once. */
export const resetStudentPassword = teacherHandler(sl.resetStudentPasswordInput, async ({ user, meta, input }) =>
  sl.resetStudentPasswordOutput.parse(await sl.resetStudentPassword({ db, store, user, meta, input, adapter: accountAdapter })),
);
