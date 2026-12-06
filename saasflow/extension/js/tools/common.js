/* SaaSFlow panel - helpers the 2.0 tool catalogue files share (js/tools/*.js) */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var EASE_AR = ['ناعم', 'أسّي', 'ارتداد خلفي', 'مطاطي', 'خطي', 'ناعم من الطرفين'];
  SF.tk = {
    EASE_AR: EASE_AR,
    MODE_AR: ['دخول', 'خروج', 'دخول وخروج'],
    // panel-only length for rigs that make their own layer (the host reads p.length when nothing is selected)
    LENGTH: function (def) {
      return { id: 'length', type: 'sl', label: ['Length', 'المدة'], def: def, min: 0.2, max: 30, step: 0.1, unit: 's', applyOnly: true, group: 'timing',
        hint: ['How long the new layer runs from the playhead. Select layers first to match their length.', 'مدة الطبقة الجديدة من مؤشر الوقت. حدّد طبقات أولًا لتأخذ نفس مدتها.'] };
    },
    SHAPE_AR: ['ثابت طول المدة', 'يبدأ تدريجيًا ويقوى بالمنتصف ثم يهدأ', 'يتصاعد تدريجيًا', 'يهدأ تدريجيًا', 'ضربة ثم يتلاشى'],
    EDGES_AR: ['مرآة (بدون حواف سوداء)', 'تكبير تلقائي', 'بدون']
  };
})();
