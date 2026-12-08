/** Full database exports are managed by Lovable Cloud, not the device restore tool. */
export function AdminFullBackup() {
  return (
    <section className="panel mb-4" aria-label="Full campus backup">
      <h2 className="mb-1 text-lg font-bold">Full campus backup</h2>
      <p className="mb-3 text-sm">
        सबै शिक्षकको डाटा, क्याम्पसका साझा डाटा र लग-इन खातासहितको पूर्ण ब्याकअप Lovable Cloud बाट लिनुहोस्।
        यसका लागि Lovable मा यस project को व्यवस्थापन पहुँच चाहिन्छ; app को Admin भूमिका मात्र पर्याप्त हुँदैन।
      </p>
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer font-semibold">How to back up everything</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          <li>Lovable मा यो project खोल्नुहोस्। More → Database → Manage → Settings मा जानुहोस्।</li>
          <li>Export project data अन्तर्गत Export data थिच्नुहोस्। Database कार्डमा Export → Start export थिच्नुहोस्।</li>
          <li>इमेलमा आउने लिंकबाट वा More → Storage बाट तयार भएको फाइल डाउनलोड गर्नुहोस्।</li>
          <li>फोटो र अपलोड गरिएका अन्य फाइलहरू यो export मा पर्दैनन्। तिनलाई More → Storage बाट छुट्टै डाउनलोड गर्नुहोस्।</li>
        </ol>
        <p className="mt-3 text-sm">यो export मा डाटाबेसको संरचना, सबै डाटा र खाताका पासवर्ड ह्यास समावेश हुन्छन्। गोप्य कुञ्जी र लग-इन प्रदायकका सेटिङ समावेश हुँदैनन्। Export दिनमा एकपटक गर्न मिल्छ।</p>
      </details>
      <p className="mt-3 text-sm font-medium">
        तल वा माथि रहेको डिभाइस ब्याकअपलाई पूर्ण क्याम्पस ब्याकअप नमान्नुहोस्। पूर्ण export लाई त्यसको Restore मा अपलोड नगर्नुहोस्।
        ब्याकअपमा व्यक्तिगत डाटा हुने भएकाले सुरक्षित ठाउँमा राख्नुहोस्।
      </p>
    </section>
  );
}
