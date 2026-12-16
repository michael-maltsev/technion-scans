'use strict';

/* exported isCommentLanguageAllowed */

// Comments are limited to Hebrew and English. The studies are in Hebrew and
// nearly all students speak Hebrew and English, and comments are meant for
// everyone, not only for the part of the students who know another language.
//
// Arabic transliterated to Latin (Arabizi) or Hebrew letters is blocked only
// when it's unambiguous: Hebrew slang borrows Arabic words, so missing an
// Arabic comment is preferred over blocking a legitimate one. The checks are
// Arabic-specific only because Arabic comments are common; specific checks for
// other languages will be added if comments in them are posted.
var isCommentLanguageAllowed = (function () {
    // Hebrew, English and Greek (for scientific notation) letters only; digits,
    // punctuation, symbols and emojis are always allowed.
    // Not a literal: the unicode flag isn't parsed with the eslint ecmaVersion.
    var foreignScriptRegex = new RegExp(
        '[^\\p{Script=Hebrew}\\p{Script=Latin}\\p{Script=Greek}\\p{Script=Common}\\p{Script=Inherited}]', 'u');

    // Arabic words that are neither Hebrew nor English words. Loanwords common
    // in Hebrew slang (yalla, habibi, wallah) are left out on purpose.
    var arabicWords = wordSet([
        'inta', 'inte', 'inti', 'enta', 'ente', 'enti', 'shu', 'shou', 'sho', 'mish', 'msh',
        'ktir', 'kteer', 'mnih', 'kifak', 'kifik', 'keefak', 'leish', 'heik', 'biddi', 'kaman',
        'אנת', 'אנתי', 'אנתו', 'שו', 'ענדי', 'כתיר', 'ליש', 'הלק', 'כמאן', 'בעדין', 'עשאן',
        'לאזם', 'בדך', 'עלא', 'האדא', 'כיפכ', 'כיפק'
    ]);

    // Function words of Hebrew and English sentences that Arabic doesn't share.
    var hebrewOrEnglishWords = wordSet([
        'של', 'את', 'זה', 'זאת', 'הזה', 'הזאת', 'אני', 'יש', 'גם', 'רק', 'אבל', 'מאוד', 'שלא',
        'the', 'is', 'are', 'was', 'and', 'of', 'to', 'for', 'with', 'this', 'that', 'it', 'not'
    ]);

    // Words that block on their own, even within a Hebrew sentence: "good luck"
    // and "my dears" spelled with Arabizi digits or in Hebrew letters, e.g.
    // balnja7, 7abaybi, באלנג'אח.
    var definiteArabicRegexes = [
        /^w?b[aeiu]*l?n[aeiu]*j[aeiu]*7+$/,
        /^w?7[a-z]*b[a-z]*b[a-z]*$/,
        /^ו?ב[אי]?ל?נג'א+ח+$/
    ];

    function isDefiniteArabicWord(word) {
        return definiteArabicRegexes.some(function (regex) {
            return regex.test(word);
        });
    }

    function wordSet(words) {
        var set = Object.create(null);
        words.forEach(function (word) {
            set[word] = true;
        });
        return set;
    }

    // A digit standing for an Arabic letter, e.g. 3'ale, 3ala, ma3ak. Enough
    // letters are required around it to rule out ordinals (3rd), units (5min),
    // codes (hw2a, q3b) and roman numeral sub-items (2iii, hw3iv).
    function isArabiziDigitWord(word) {
        if (!/^[a-z0-9']+$/.test(word) ||
            word.replace(/[^a-z]/g, '').length < 3 ||
            /\d[ivx]+$/.test(word)) {
            return false;
        }

        return /[235679]'[a-z]/.test(word) ||
            /^[235679][aeiou]/.test(word) ||
            /[a-z]{2}[235679][a-z]{2}/.test(word);
    }

    // Requires a definite Arabic word, a comment that is a single Arabizi digit
    // word, or two distinct Arabic words without clear Hebrew or English
    // sentence structure.
    function isTransliteratedArabic(comment) {
        var words = comment.toLowerCase()
            .replace(/\S+:\/\/\S*/g, ' ') // URL tokens can look like Arabizi.
            .replace(/[\u2019\u05f3]/g, '\'') // Smart apostrophe, geresh.
            .replace(/[\u201c\u201d\u05f4]/g, '"') // Smart quotes, gershayim.
            .match(/[a-z0-9א-ת'"]+/g) || [];

        var seen = Object.create(null);
        var arabicCount = 0;
        var hebrewOrEnglishCount = 0;
        var letterWordCount = 0;
        var digitWordCount = 0;
        var definite = false;
        words.forEach(function (word) {
            word = word.replace(/^['"]+|['"]+$/g, '');
            if (/[a-zא-ת]/.test(word)) {
                letterWordCount++;
            }

            // Variants differing only in digits (2opt, 3opt) count once.
            var key = word.replace(/\d/g, '0');
            if (!word || seen[key]) {
                return;
            }
            seen[key] = true;

            if (isDefiniteArabicWord(word)) {
                definite = true;
            } else if (isArabiziDigitWord(word)) {
                arabicCount++;
                digitWordCount++;
            } else if (arabicWords[word]) {
                arabicCount++;
            } else if (hebrewOrEnglishWords[word]) {
                hebrewOrEnglishCount++;
            }
        });

        if (definite || (letterWordCount === 1 && digitWordCount === 1)) {
            return true;
        }

        return arabicCount >= 2 && hebrewOrEnglishCount < 2;
    }

    return function (comment) {
        return !foreignScriptRegex.test(comment) && !isTransliteratedArabic(comment);
    };
})();
